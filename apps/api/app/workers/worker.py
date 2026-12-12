from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
import logging

from arq import create_pool, cron
from arq.connections import RedisSettings
from sqlalchemy import select

from app.core.config import get_settings
from app.core.database import AsyncSessionLocal
from app.models.entities import Coupon, CouponSourceType, CouponStatus, Platform, Product
from app.services.enrichment import enrich_coupon_pipeline, get_provider_for_platform, upsert_product
from app.services.pricing import compute_final_price, evaluate_price_verdict

logger = logging.getLogger(__name__)


async def verify_and_enrich_coupon(ctx: dict, coupon_id: str) -> str:
    async with AsyncSessionLocal() as session:
        coupon = await enrich_coupon_pipeline(session, coupon_id)
        return f"enriched:{coupon.id}:{coupon.status.value}" if coupon else "not_found"


async def expire_and_audit_coupons(ctx: dict) -> dict[str, int]:
    """Run every 30 min: expire outdated coupons & pause high-invalid-report coupons."""
    now = datetime.now(timezone.utc)
    expired_count = 0
    flagged_count = 0

    async with AsyncSessionLocal() as session:
        expired_stmt = select(Coupon).where(
            Coupon.status == CouponStatus.ACTIVE,
            Coupon.expires_at.is_not(None),
            Coupon.expires_at <= now,
        )
        for coupon in (await session.execute(expired_stmt)).scalars().all():
            coupon.status = CouponStatus.EXPIRED
            expired_count += 1

        flagged_stmt = select(Coupon).where(
            Coupon.status == CouponStatus.ACTIVE,
            Coupon.reported_invalid_count >= 3,
        )
        for coupon in (await session.execute(flagged_stmt)).scalars().all():
            coupon.status = CouponStatus.PENDING_REVIEW
            coupon.review_notes = (
                f"⚠️ 用户连续反馈失效 ({coupon.reported_invalid_count} 次)，已自动暂停展示待复核"
            )
            flagged_count += 1

        await session.commit()

    return {"expired": expired_count, "flagged": flagged_count}


async def verify_active_clearance_prices(ctx: dict) -> int:
    """Run every 6h: recheck active seller clearance prices to catch stealth price hikes."""
    checked = 0
    async with AsyncSessionLocal() as session:
        stmt = select(Coupon).where(
            Coupon.status == CouponStatus.ACTIVE,
            Coupon.source_type == CouponSourceType.SELLER_CLEARANCE,
            Coupon.product_id.is_not(None),
        )
        coupons = (await session.execute(stmt.limit(50))).scalars().all()
        for coupon in coupons:
            product = await session.get(Product, coupon.product_id)
            if not product:
                continue
            provider = get_provider_for_platform(product.platform)
            fetched = await provider.fetch_by_id(product.external_id)
            if not fetched:
                continue
            product = await upsert_product(session, fetched, category_override=product.category_slug)
            final_price = compute_final_price(
                product.current_price_mxn,
                coupon.discount_type,
                coupon.discount_value,
                coupon.stackable_clip_coupon_pct,
            )
            verdict, real_pct = evaluate_price_verdict(
                current_price_mxn=product.current_price_mxn,
                final_price_mxn=final_price,
                avg_30d_price_mxn=product.avg_30d_price_mxn,
                lowest_90d_price_mxn=product.lowest_90d_price_mxn,
            )
            coupon.final_price_mxn = final_price
            coupon.real_discount_pct = real_pct
            coupon.price_verdict = verdict
            coupon.last_verified_at = datetime.now(timezone.utc)
            if verdict.value == "inflated_warning" or real_pct < Decimal("15"):
                coupon.status = CouponStatus.PENDING_REVIEW
                coupon.review_notes = "⚠️ 定时巡检发现原价波动或折扣失真，已自动暂停"
            checked += 1
        await session.commit()
    return checked


async def snapshot_hot_ml_prices(ctx: dict) -> int:
    """Daily snapshot for hot Mercado Libre MX products to build proprietary price history."""
    updated = 0
    async with AsyncSessionLocal() as session:
        stmt = (
            select(Product)
            .where(Product.platform == Platform.MERCADOLIBRE_MX)
            .order_by(Product.updated_at.asc())
            .limit(200)
        )
        products = (await session.execute(stmt)).scalars().all()
        provider = get_provider_for_platform(Platform.MERCADOLIBRE_MX)
        for prod in products:
            fetched = await provider.fetch_by_id(prod.external_id)
            if fetched:
                await upsert_product(session, fetched, category_override=prod.category_slug)
                updated += 1
        await session.commit()
    return updated


async def enqueue_coupon_enrichment(coupon_id: str) -> bool:
    """Try enqueueing on ARQ Redis; return False if Redis unavailable so caller can run inline."""
    try:
        redis_settings = RedisSettings.from_dsn(get_settings().redis_url)
        redis_settings.conn_retries = 0
        redis_settings.conn_timeout = 1
        pool = await create_pool(redis_settings)
        try:
            await pool.enqueue_job("verify_and_enrich_coupon", coupon_id)
            return True
        finally:
            await pool.aclose()
    except Exception as exc:
        logger.info("ARQ Redis unavailable (%s); falling back to inline background task", exc)
        return False


class WorkerSettings:
    functions = [verify_and_enrich_coupon]
    cron_jobs = [
        cron(expire_and_audit_coupons, minute={0, 30}),
        cron(verify_active_clearance_prices, hour={0, 6, 12, 18}, minute=15),
        cron(snapshot_hot_ml_prices, hour=10, minute=0),  # 04:00 Mexico City (UTC-6)
    ]
    redis_settings = RedisSettings.from_dsn(get_settings().redis_url)
