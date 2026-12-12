from __future__ import annotations

import asyncio
import hashlib
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.core.redis import get_cache
from app.models.entities import (
    Coupon,
    CouponSourceType,
    CouponStatus,
    Platform,
    PriceVerdict,
    Product,
    SearchGap,
)
from app.providers.amazon import get_amazon_provider
from app.providers.mercadolibre import get_ml_provider
from app.schemas.dto import CouponCardDTO, ProductSummaryDTO, SearchResponse
from app.services.enrichment import get_provider_for_platform, upsert_product
from app.services.pricing import compute_clearance_score, normalize_spanish_text


def build_product_dto(product: Product) -> ProductSummaryDTO:
    provider = get_provider_for_platform(product.platform)
    return ProductSummaryDTO(
        id=product.id,
        platform=product.platform,
        external_id=product.external_id,
        title_es=product.title_es,
        brand=product.brand,
        category_slug=product.category_slug,
        image_url=product.image_url,
        raw_url=product.raw_url,
        current_price_mxn=product.current_price_mxn,
        list_price_mxn=product.list_price_mxn,
        avg_30d_price_mxn=product.avg_30d_price_mxn,
        lowest_90d_price_mxn=product.lowest_90d_price_mxn,
        rating=product.rating,
        review_count=product.review_count,
        is_local_warehouse=product.is_local_warehouse,
        msi_months=product.msi_months,
        price_updated_at=product.price_updated_at,
        affiliate_url=provider.build_affiliate_url(product.raw_url),
    )


def build_coupon_dto(coupon: Coupon) -> CouponCardDTO:
    api_base = get_settings().api_base_url.rstrip("/")
    return CouponCardDTO(
        id=coupon.id,
        slug=coupon.slug,
        short_code=coupon.short_code,
        source_type=coupon.source_type,
        platform=coupon.platform,
        promo_code=coupon.promo_code,
        stackable_clip_coupon_pct=coupon.stackable_clip_coupon_pct,
        min_spend_mxn=coupon.min_spend_mxn,
        bank_name=coupon.bank_name,
        discount_type=coupon.discount_type,
        discount_value=coupon.discount_value,
        final_price_mxn=coupon.final_price_mxn,
        real_discount_pct=coupon.real_discount_pct,
        price_verdict=coupon.price_verdict,
        ai_title_es=coupon.ai_title_es,
        ai_bullets_es=coupon.ai_bullets_es or [],
        is_sponsored=coupon.is_sponsored,
        valid_clicks=coupon.valid_clicks,
        copy_code_count=coupon.copy_code_count,
        reported_valid_count=coupon.reported_valid_count,
        reported_invalid_count=coupon.reported_invalid_count,
        expires_at=coupon.expires_at,
        go_url=f"{api_base}/go/{coupon.short_code}",
        product=build_product_dto(coupon.product) if coupon.product else None,
    )


async def record_search_gap(session: AsyncSession, normalized_query: str, has_clearance: bool) -> None:
    if not normalized_query or len(normalized_query) < 2:
        return
    existing = await session.get(SearchGap, normalized_query)
    now = datetime.now(timezone.utc)
    if existing is None:
        session.add(
            SearchGap(
                normalized_query=normalized_query,
                search_count=1,
                zero_clearance_count=0 if has_clearance else 1,
                last_searched_at=now,
            )
        )
    else:
        existing.search_count += 1
        if not has_clearance:
            existing.zero_clearance_count += 1
        existing.last_searched_at = now
    await session.commit()


async def hybrid_search(
    session: AsyncSession,
    *,
    query: str,
    category: str | None = None,
    platform: Platform | None = None,
) -> SearchResponse:
    normalized = normalize_spanish_text(query)
    cache = get_cache()
    cache_key = f"search:mx:{hashlib.md5(f'{normalized}|{category}|{platform}'.encode()).hexdigest()}"

    cached_payload = await cache.get_json(cache_key)
    if cached_payload:
        resp = SearchResponse.model_validate(cached_payload)
        resp.cached = True
        await record_search_gap(session, normalized, has_clearance=len(resp.clearance_coupons) > 0)
        return resp

    tokens = [t for t in normalized.split(" ") if len(t) >= 2][:5]
    now = datetime.now(timezone.utc)

    # 1. Local B2B clearance coupons (guardrail: active, non-expired, not inflated, rating >= 4.0)
    clearance_stmt = (
        select(Coupon)
        .options(selectinload(Coupon.product))
        .outerjoin(Product, Coupon.product_id == Product.id)
        .where(
            Coupon.status == CouponStatus.ACTIVE,
            Coupon.source_type == CouponSourceType.SELLER_CLEARANCE,
            Coupon.price_verdict != PriceVerdict.INFLATED_WARNING,
            or_(Coupon.expires_at.is_(None), Coupon.expires_at > now),
        )
    )
    if platform:
        clearance_stmt = clearance_stmt.where(Coupon.platform == platform)
    if category:
        clearance_stmt = clearance_stmt.where(Product.category_slug == category)
    if tokens:
        token_filters = [
            or_(
                Coupon.slug.ilike(f"%{tok}%"),
                Coupon.ai_title_es.ilike(f"%{tok}%"),
                Product.title_norm.ilike(f"%{tok}%"),
                Product.title_es.ilike(f"%{tok}%"),
                Product.brand.ilike(f"%{tok}%"),
                Product.category_slug.ilike(f"%{tok}%"),
            )
            for tok in tokens
        ]
        clearance_stmt = clearance_stmt.where(or_(*token_filters))

    raw_clearance = (await session.execute(clearance_stmt.limit(20))).scalars().all()
    eligible_clearance = [
        c
        for c in raw_clearance
        if c.product is None or c.product.rating is None or c.product.rating >= Decimal("4.0")
    ]
    eligible_clearance.sort(
        key=lambda c: compute_clearance_score(
            real_discount_pct=c.real_discount_pct,
            rating=c.product.rating if c.product else Decimal("4.0"),
            created_at=c.created_at,
            boost_weight=c.boost_weight,
        ),
        reverse=True,
    )
    top_clearance = [build_coupon_dto(c) for c in eligible_clearance[:3]]

    # 2. Local dual-platform products
    prod_stmt = select(Product)
    if platform:
        prod_stmt = prod_stmt.where(Product.platform == platform)
    if category:
        prod_stmt = prod_stmt.where(Product.category_slug == category)
    if tokens:
        prod_filters = [
            or_(
                Product.title_norm.ilike(f"%{tok}%"),
                Product.title_es.ilike(f"%{tok}%"),
                Product.brand.ilike(f"%{tok}%"),
                Product.category_slug.ilike(f"%{tok}%"),
            )
            for tok in tokens
        ]
        prod_stmt = prod_stmt.where(or_(*prod_filters))
    local_products = list((await session.execute(prod_stmt.limit(12))).scalars().all())

    # Supplement from external providers if local cache has < 4 hits and query is non-empty
    if len(local_products) < 4 and normalized:
        tasks = []
        if platform in (None, Platform.AMAZON_MX):
            tasks.append(get_amazon_provider().search(query, limit=3))
        if platform in (None, Platform.MERCADOLIBRE_MX):
            tasks.append(get_ml_provider().search(query, limit=3))
        try:
            fetched_groups = await asyncio.wait_for(
                asyncio.gather(*tasks, return_exceptions=True),
                timeout=2.5,
            )
            seen_ids = {(p.platform, p.external_id) for p in local_products}
            for group in fetched_groups:
                if isinstance(group, list):
                    for item in group:
                        key = (item.platform, item.external_id)
                        if key not in seen_ids:
                            saved = await upsert_product(session, item)
                            local_products.append(saved)
                            seen_ids.add(key)
            await session.commit()
        except asyncio.TimeoutError:
            pass

    local_products.sort(key=lambda p: p.current_price_mxn)

    # 3. Public / Bank promos fallback (ensures non-3C searches always have usable coupons)
    pub_stmt = (
        select(Coupon)
        .options(selectinload(Coupon.product))
        .where(
            Coupon.status == CouponStatus.ACTIVE,
            Coupon.source_type.in_([CouponSourceType.PLATFORM_PUBLIC, CouponSourceType.BANK_PROMO]),
            or_(Coupon.expires_at.is_(None), Coupon.expires_at > now),
        )
        .order_by(Coupon.boost_weight.desc(), Coupon.discount_value.desc())
        .limit(6)
    )
    if platform:
        pub_stmt = pub_stmt.where(Coupon.platform == platform)
    public_promos = [build_coupon_dto(c) for c in (await session.execute(pub_stmt)).scalars().all()]

    response = SearchResponse(
        query=query,
        normalized_query=normalized,
        clearance_coupons=top_clearance,
        platform_products=[build_product_dto(p) for p in local_products[:12]],
        public_promos=public_promos,
        cached=False,
    )

    await cache.set_json(
        cache_key,
        response.model_dump(mode="json"),
        ttl_seconds=get_settings().search_cache_ttl,
    )
    await record_search_gap(session, normalized, has_clearance=len(top_clearance) > 0)
    return response
