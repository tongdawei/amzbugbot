from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.entities import (
    Coupon,
    CouponStatus,
    Platform,
    PriceSnapshot,
    Product,
)
from app.providers.amazon import get_amazon_provider
from app.providers.base import ProductData
from app.providers.llm import get_llm_provider
from app.providers.mercadolibre import get_ml_provider
from app.services.pricing import (
    compute_final_price,
    evaluate_price_verdict,
    normalize_spanish_text,
    slugify,
)


def get_provider_for_platform(platform: Platform):
    if platform == Platform.AMAZON_MX:
        return get_amazon_provider()
    return get_ml_provider()


async def upsert_product(
    session: AsyncSession,
    data: ProductData,
    category_override: str | None = None,
) -> Product:
    stmt = select(Product).where(
        Product.platform == data.platform,
        Product.external_id == data.external_id,
    )
    existing = (await session.execute(stmt)).scalar_one_or_none()
    now = datetime.now(timezone.utc)
    title_norm = normalize_spanish_text(f"{data.title_es} {data.brand or ''} {data.category_slug}")

    if existing is None:
        product = Product(
            platform=data.platform,
            external_id=data.external_id,
            gtin_ean=data.gtin_ean,
            title_raw=data.title_raw,
            title_es=data.title_es,
            title_norm=title_norm,
            brand=data.brand,
            category_slug=category_override or data.category_slug,
            image_url=data.image_url,
            raw_url=data.raw_url,
            current_price_mxn=data.current_price_mxn,
            list_price_mxn=data.list_price_mxn,
            avg_30d_price_mxn=data.avg_30d_price_mxn,
            lowest_90d_price_mxn=data.lowest_90d_price_mxn,
            rating=data.rating,
            review_count=data.review_count,
            is_local_warehouse=data.is_local_warehouse,
            msi_months=data.msi_months,
            price_updated_at=now,
        )
        session.add(product)
        await session.flush()
    else:
        product = existing
        product.title_raw = data.title_raw or product.title_raw
        product.title_es = data.title_es or product.title_es
        product.brand = data.brand or product.brand
        product.title_norm = normalize_spanish_text(
            f"{product.title_es} {product.brand or ''} {category_override or product.category_slug}"
        )
        product.gtin_ean = data.gtin_ean or product.gtin_ean
        if category_override:
            product.category_slug = category_override
        product.image_url = data.image_url or product.image_url
        product.raw_url = data.raw_url or product.raw_url
        if data.current_price_mxn > 0:
            product.current_price_mxn = data.current_price_mxn
        if data.list_price_mxn is not None:
            product.list_price_mxn = data.list_price_mxn
        if data.avg_30d_price_mxn is not None:
            product.avg_30d_price_mxn = data.avg_30d_price_mxn
        if data.lowest_90d_price_mxn is not None:
            product.lowest_90d_price_mxn = data.lowest_90d_price_mxn
        if data.rating is not None:
            product.rating = data.rating
        if data.review_count:
            product.review_count = data.review_count
        product.is_local_warehouse = data.is_local_warehouse
        product.msi_months = data.msi_months
        product.price_updated_at = now

    if data.history:
        existing_snaps = (
            await session.execute(
                select(PriceSnapshot.id).where(PriceSnapshot.product_id == product.id).limit(1)
            )
        ).first()
        if not existing_snaps:
            for point in data.history:
                session.add(
                    PriceSnapshot(
                        product_id=product.id,
                        price_mxn=point.price_mxn,
                        source=point.source,
                        recorded_at=point.recorded_at,
                    )
                )
        elif data.current_price_mxn > 0:
            session.add(
                PriceSnapshot(
                    product_id=product.id,
                    price_mxn=data.current_price_mxn,
                    source=data.history[-1].source,
                    recorded_at=now,
                )
            )

    await session.flush()
    return product


async def enrich_coupon_pipeline(session: AsyncSession, coupon_id: str) -> Coupon | None:
    """Fetch product metadata & history, run anti-fake-discount checks, generate Mexican Spanish copy."""
    stmt = select(Coupon).where(Coupon.id == coupon_id)
    coupon = (await session.execute(stmt)).scalar_one_or_none()
    if coupon is None or coupon.product_id is None:
        return coupon

    product = (
        await session.execute(select(Product).where(Product.id == coupon.product_id))
    ).scalar_one_or_none()
    if product is None:
        return coupon

    provider = get_provider_for_platform(product.platform)
    fetched = await provider.fetch_by_id(product.external_id)
    if fetched is not None:
        product = await upsert_product(session, fetched, category_override=product.category_slug)

    final_price = compute_final_price(
        current_price_mxn=product.current_price_mxn,
        discount_type=coupon.discount_type,
        discount_value=coupon.discount_value,
        stackable_clip_coupon_pct=coupon.stackable_clip_coupon_pct,
    )
    verdict, real_discount_pct = evaluate_price_verdict(
        current_price_mxn=product.current_price_mxn,
        final_price_mxn=final_price,
        avg_30d_price_mxn=product.avg_30d_price_mxn,
        lowest_90d_price_mxn=product.lowest_90d_price_mxn,
    )

    settings = get_settings()
    go_url = f"{settings.api_base_url.rstrip('/')}/go/{coupon.short_code}"
    if coupon.slug.startswith("pendiente-"):
        coupon.slug = slugify(product.title_es, suffix=coupon.short_code)
    pwa_url = f"{settings.app_base_url.rstrip('/')}/oferta/{coupon.slug}"

    llm = get_llm_provider()
    copy = await llm.generate_deal_copy(
        title=product.title_es,
        platform=product.platform,
        original_price_mxn=product.current_price_mxn,
        final_price_mxn=final_price,
        real_discount_pct=real_discount_pct,
        promo_code=coupon.promo_code,
        go_url=go_url,
        pwa_url=pwa_url,
        seller_note_zh=coupon.seller_note_zh,
        is_local_warehouse=product.is_local_warehouse,
        msi_months=product.msi_months,
    )

    coupon.final_price_mxn = final_price
    coupon.real_discount_pct = real_discount_pct
    coupon.price_verdict = verdict
    coupon.ai_title_es = copy.ai_title_es
    coupon.ai_bullets_es = copy.ai_bullets_es
    coupon.social_post_wa = copy.social_post_wa
    coupon.social_post_fb = copy.social_post_fb
    coupon.last_verified_at = datetime.now(timezone.utc)

    # Hard quality guardrails shown to admin in review_notes
    warnings: list[str] = []
    if real_discount_pct < Decimal("35"):
        warnings.append(f"真实折扣率仅 {real_discount_pct}%（低于 35% 冷启动建议门槛）")
    if product.rating is not None and product.rating < Decimal("4.0"):
        warnings.append(f"评分偏低 ({product.rating})")
    if verdict.value == "inflated_warning":
        warnings.append("Keepa/历史价检测到疑似先涨后降")
    if warnings and not coupon.review_notes:
        coupon.review_notes = "⚠️ 自动初审提示：" + "；".join(warnings)

    if coupon.status == CouponStatus.PENDING_VERIFY:
        coupon.status = CouponStatus.PENDING_REVIEW

    await session.commit()
    await _notify_admin_if_configured(coupon)
    return coupon


async def _notify_admin_if_configured(coupon: Coupon) -> None:
    webhook = get_settings().admin_notify_webhook_url
    if not webhook:
        return
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.post(
                webhook,
                json={
                    "text": (
                        f"[AmzBugBot 待审核] {coupon.ai_title_es}\n"
                        f"折扣: {coupon.real_discount_pct}% | 防伪: {coupon.price_verdict.value}\n"
                        f"回执码: {coupon.lookup_token}"
                    )
                },
            )
    except Exception:
        return
