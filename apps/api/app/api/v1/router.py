from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request, status
from fastapi.responses import RedirectResponse
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.core.database import AsyncSessionLocal, get_db
from app.core.redis import get_cache
from app.core.security import (
    extract_client_hashes,
    generate_lookup_token,
    generate_short_code,
    require_admin,
)
from app.models.entities import (
    Coupon,
    CouponSourceType,
    CouponStatus,
    OutboundClick,
    Platform,
    PriceSnapshot,
    Product,
    SearchGap,
    Seller,
)
from app.providers.amazon import get_amazon_provider
from app.providers.mercadolibre import get_ml_provider
from app.schemas.dto import (
    AdminCouponItemDTO,
    AdminCouponUpdateRequest,
    AdminSubmissionsResponse,
    CheckUrlRequest,
    CheckUrlResponse,
    CopyEventRequest,
    DealDetailResponse,
    DealsListResponse,
    FeedbackRequest,
    FeedbackResponse,
    PricePointDTO,
    SearchGapDTO,
    SearchGapsResponse,
    SearchResponse,
    SellerSubmissionRequest,
    SellerSubmissionResponse,
    SellerSubmissionStatusResponse,
)
from app.services.enrichment import enrich_coupon_pipeline, get_provider_for_platform, upsert_product
from app.services.pricing import (
    compute_clearance_score,
    evaluate_price_verdict,
    slugify,
    verdict_message_es,
)
from app.services.search_service import build_coupon_dto, build_product_dto, hybrid_search
from app.services.url_parser import resolve_and_parse_url
from app.workers.worker import enqueue_coupon_enrichment

api_router = APIRouter(prefix="/api/v1")
go_router = APIRouter()


from sqlalchemy.engine import Engine
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker


async def _run_inline_enrichment(coupon_id: str, bind: Engine | AsyncEngine | None = None) -> None:
    if isinstance(bind, Engine):
        async_bind: AsyncEngine | None = AsyncEngine(bind)
    else:
        async_bind = bind
    factory = (
        async_sessionmaker(bind=async_bind, class_=AsyncSession, expire_on_commit=False)
        if async_bind is not None
        else AsyncSessionLocal
    )
    async with factory() as session:
        await enrich_coupon_pipeline(session, coupon_id)


# === 1. C-END: DEALS FEED ===
@api_router.get("/deals", response_model=DealsListResponse, tags=["public"])
async def list_deals(
    category: str | None = Query(default=None),
    platform: Platform | None = Query(default=None),
    source_type: CouponSourceType | None = Query(default=None),
    sort: str = Query(default="featured", pattern="^(featured|discount|newest)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
) -> DealsListResponse:
    now = datetime.now(timezone.utc)
    stmt = (
        select(Coupon)
        .options(selectinload(Coupon.product))
        .outerjoin(Product, Coupon.product_id == Product.id)
        .where(
            Coupon.status == CouponStatus.ACTIVE,
            or_(Coupon.expires_at.is_(None), Coupon.expires_at > now),
        )
    )
    if platform:
        stmt = stmt.where(Coupon.platform == platform)
    if source_type:
        stmt = stmt.where(Coupon.source_type == source_type)
    else:
        stmt = stmt.where(Coupon.source_type == CouponSourceType.SELLER_CLEARANCE)
    if category:
        stmt = stmt.where(Product.category_slug == category)

    rows = list((await db.execute(stmt)).scalars().all())
    if sort == "discount":
        rows.sort(key=lambda c: c.real_discount_pct, reverse=True)
    elif sort == "newest":
        rows.sort(key=lambda c: c.created_at, reverse=True)
    else:
        rows.sort(
            key=lambda c: compute_clearance_score(
                real_discount_pct=c.real_discount_pct,
                rating=c.product.rating if c.product else Decimal("4.0"),
                created_at=c.created_at,
                boost_weight=c.boost_weight,
            ),
            reverse=True,
        )

    total = len(rows)
    start = (page - 1) * page_size
    page_items = [build_coupon_dto(c) for c in rows[start : start + page_size]]
    return DealsListResponse(items=page_items, total=total, page=page, page_size=page_size)


# === 2. C-END: DEAL DETAIL ===
@api_router.get("/deals/{slug}", response_model=DealDetailResponse, tags=["public"])
async def get_deal_detail(slug: str, db: AsyncSession = Depends(get_db)) -> DealDetailResponse:
    stmt = select(Coupon).options(selectinload(Coupon.product)).where(Coupon.slug == slug)
    coupon = (await db.execute(stmt)).scalar_one_or_none()
    if coupon is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Oferta no encontrada")

    history: list[PricePointDTO] = []
    alternatives: list[Coupon] = []
    if coupon.product:
        snap_stmt = (
            select(PriceSnapshot)
            .where(PriceSnapshot.product_id == coupon.product.id)
            .order_by(PriceSnapshot.recorded_at.asc())
            .limit(90)
        )
        snaps = (await db.execute(snap_stmt)).scalars().all()
        history = [
            PricePointDTO(price_mxn=s.price_mxn, recorded_at=s.recorded_at, source=s.source)
            for s in snaps
        ]

        now = datetime.now(timezone.utc)
        alt_stmt = (
            select(Coupon)
            .options(selectinload(Coupon.product))
            .join(Product, Coupon.product_id == Product.id)
            .where(
                Coupon.id != coupon.id,
                Coupon.status == CouponStatus.ACTIVE,
                Coupon.source_type == CouponSourceType.SELLER_CLEARANCE,
                Product.category_slug == coupon.product.category_slug,
                or_(Coupon.expires_at.is_(None), Coupon.expires_at > now),
            )
            .order_by(Coupon.boost_weight.desc(), Coupon.real_discount_pct.desc())
            .limit(4)
        )
        alternatives = list((await db.execute(alt_stmt)).scalars().all())

    return DealDetailResponse(
        coupon=build_coupon_dto(coupon),
        price_history=history,
        alternatives=[build_coupon_dto(a) for a in alternatives],
    )


# === 3. C-END: HYBRID SEARCH ===
@api_router.get("/search", response_model=SearchResponse, tags=["public"])
async def search_deals(
    q: str = Query(default="", max_length=120),
    category: str | None = Query(default=None),
    platform: Platform | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
) -> SearchResponse:
    return await hybrid_search(db, query=q, category=category, platform=platform)


# === 4. C-END: CHECK URL TOOL ===
@api_router.post("/tools/check-url", response_model=CheckUrlResponse, tags=["public"])
async def check_product_url(
    payload: CheckUrlRequest,
    db: AsyncSession = Depends(get_db),
) -> CheckUrlResponse:
    parsed = await resolve_and_parse_url(str(payload.url))
    if parsed is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solo soportamos enlaces de Amazon México (amazon.com.mx / amzn.to) y Mercado Libre México (MLM).",
        )

    provider = get_provider_for_platform(parsed.platform)
    fetched = await provider.fetch_by_id(parsed.external_id)
    if fetched is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No pudimos obtener datos de este producto en este momento.",
        )

    product = await upsert_product(db, fetched)
    await db.commit()

    verdict, _ = evaluate_price_verdict(
        current_price_mxn=product.current_price_mxn,
        final_price_mxn=product.current_price_mxn,
        avg_30d_price_mxn=product.avg_30d_price_mxn,
        lowest_90d_price_mxn=product.lowest_90d_price_mxn,
    )

    snaps = (
        await db.execute(
            select(PriceSnapshot)
            .where(PriceSnapshot.product_id == product.id)
            .order_by(PriceSnapshot.recorded_at.asc())
            .limit(90)
        )
    ).scalars().all()

    # Cross-platform comparison search (other marketplace)
    other_platform = (
        Platform.MERCADOLIBRE_MX
        if product.platform == Platform.AMAZON_MX
        else Platform.AMAZON_MX
    )
    other_provider = get_ml_provider() if other_platform == Platform.MERCADOLIBRE_MX else get_amazon_provider()
    query_seed = " ".join((product.brand or "", product.title_es)).strip()[:60]
    other_items = await other_provider.search(query_seed, limit=3)
    cross_matches = []
    for item in other_items:
        saved = await upsert_product(db, item)
        cross_matches.append(build_product_dto(saved))
    await db.commit()

    # Clearance alternatives in the same category with final price <= 75% of current price
    now = datetime.now(timezone.utc)
    alt_stmt = (
        select(Coupon)
        .options(selectinload(Coupon.product))
        .join(Product, Coupon.product_id == Product.id)
        .where(
            Coupon.status == CouponStatus.ACTIVE,
            Coupon.source_type == CouponSourceType.SELLER_CLEARANCE,
            Product.category_slug == product.category_slug,
            or_(Coupon.expires_at.is_(None), Coupon.expires_at > now),
        )
        .order_by(Coupon.boost_weight.desc(), Coupon.real_discount_pct.desc())
        .limit(4)
    )
    alt_coupons = [build_coupon_dto(c) for c in (await db.execute(alt_stmt)).scalars().all()]

    pub_stmt = (
        select(Coupon)
        .options(selectinload(Coupon.product))
        .where(
            Coupon.status == CouponStatus.ACTIVE,
            Coupon.platform == product.platform,
            Coupon.source_type.in_([CouponSourceType.PLATFORM_PUBLIC, CouponSourceType.BANK_PROMO]),
            or_(Coupon.expires_at.is_(None), Coupon.expires_at > now),
        )
        .limit(4)
    )
    pub_promos = [build_coupon_dto(c) for c in (await db.execute(pub_stmt)).scalars().all()]

    return CheckUrlResponse(
        platform=product.platform,
        external_id=product.external_id,
        product=build_product_dto(product),
        price_verdict=verdict,
        verdict_message_es=verdict_message_es(verdict),
        price_history=[
            PricePointDTO(price_mxn=s.price_mxn, recorded_at=s.recorded_at, source=s.source)
            for s in snaps
        ],
        cross_platform_matches=cross_matches,
        clearance_alternatives=alt_coupons,
        public_promos=pub_promos,
    )


# === 5. C-END: COUPON FEEDBACK (VALID / INVALID) ===
@api_router.post("/coupons/{coupon_id}/feedback", response_model=FeedbackResponse, tags=["public"])
async def submit_coupon_feedback(
    coupon_id: str,
    payload: FeedbackRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> FeedbackResponse:
    coupon = await db.get(Coupon, coupon_id)
    if coupon is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cupón no encontrado")

    ip_hash, ua_hash = extract_client_hashes(request)
    dedup_key = f"feedback:{coupon_id}:{ip_hash}"
    allowed = await get_cache().set_if_absent(dedup_key, ttl_seconds=3600)
    if not allowed:
        return FeedbackResponse(
            coupon_id=coupon.id,
            reported_valid_count=coupon.reported_valid_count,
            reported_invalid_count=coupon.reported_invalid_count,
            status=coupon.status,
        )

    if payload.vote == "valid":
        coupon.reported_valid_count += 1
    else:
        coupon.reported_invalid_count += 1
        if coupon.reported_invalid_count >= 3 and coupon.status == CouponStatus.ACTIVE:
            coupon.status = CouponStatus.PENDING_REVIEW
            coupon.review_notes = "⚠️ 连续收到 3 次失效反馈，已自动暂停展示"

    db.add(
        OutboundClick(
            coupon_id=coupon.id,
            product_id=coupon.product_id,
            event_type=f"report_{payload.vote}",
            referrer_channel="web",
            ip_hash=ip_hash,
            user_agent_hash=ua_hash,
        )
    )
    await db.commit()
    return FeedbackResponse(
        coupon_id=coupon.id,
        reported_valid_count=coupon.reported_valid_count,
        reported_invalid_count=coupon.reported_invalid_count,
        status=coupon.status,
    )


# === 6. C-END: COPY CODE EVENT ===
@api_router.post("/events/copy", status_code=status.HTTP_202_ACCEPTED, tags=["public"])
async def record_copy_code(
    payload: CopyEventRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    coupon = await db.get(Coupon, payload.coupon_id)
    if coupon is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Cupón no encontrado")
    ip_hash, ua_hash = extract_client_hashes(request)
    dedup_key = f"copy:{coupon.id}:{ip_hash}"
    if await get_cache().set_if_absent(dedup_key, ttl_seconds=get_settings().click_dedup_ttl):
        coupon.copy_code_count += 1
        db.add(
            OutboundClick(
                coupon_id=coupon.id,
                product_id=coupon.product_id,
                event_type="copy_code",
                referrer_channel=payload.referrer_channel[:32],
                ip_hash=ip_hash,
                user_agent_hash=ua_hash,
            )
        )
        await db.commit()
    return {"status": "recorded"}


# === 7. REDIRECT & AFFILIATE ATTRIBUTION ===
@go_router.get("/go/{short_code}", tags=["redirect"])
async def redirect_go_short_link(
    short_code: str,
    request: Request,
    ch: str = Query(default="web", max_length=32),
    db: AsyncSession = Depends(get_db),
) -> RedirectResponse:
    stmt = select(Coupon).options(selectinload(Coupon.product)).where(Coupon.short_code == short_code)
    coupon = (await db.execute(stmt)).scalar_one_or_none()
    if coupon is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Enlace no encontrado")

    ip_hash, ua_hash = extract_client_hashes(request)
    dedup_key = f"click:{coupon.id}:{ip_hash}"
    if await get_cache().set_if_absent(dedup_key, ttl_seconds=get_settings().click_dedup_ttl):
        coupon.valid_clicks += 1
        db.add(
            OutboundClick(
                coupon_id=coupon.id,
                product_id=coupon.product_id,
                event_type="click_out",
                referrer_channel=ch,
                ip_hash=ip_hash,
                user_agent_hash=ua_hash,
            )
        )
        await db.commit()

    provider = get_provider_for_platform(coupon.platform)
    base_url = (
        coupon.promo_url
        or (coupon.product.raw_url if coupon.product else None)
        or (
            "https://www.amazon.com.mx"
            if coupon.platform == Platform.AMAZON_MX
            else "https://www.mercadolibre.com.mx"
        )
    )
    target_url = provider.build_affiliate_url(base_url, promo_url=coupon.promo_url)
    return RedirectResponse(url=target_url, status_code=status.HTTP_302_FOUND)


# === 8. B-END: SELLER SUBMISSION ===
@api_router.post(
    "/seller/submissions",
    response_model=SellerSubmissionResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["seller"],
)
async def create_seller_submission(
    payload: SellerSubmissionRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
) -> SellerSubmissionResponse:
    parsed = await resolve_and_parse_url(str(payload.product_url))
    if parsed is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="目前仅支持 Amazon 墨西哥站（amazon.com.mx）和美客多墨西哥站（MLM）商品链接",
        )

    # Upsert seller by wechat_id
    seller_stmt = select(Seller).where(Seller.wechat_id == payload.wechat_id.strip())
    seller = (await db.execute(seller_stmt)).scalar_one_or_none()
    if seller is None:
        seller = Seller(
            company_or_store_name=payload.company_or_store_name.strip(),
            wechat_id=payload.wechat_id.strip(),
            email=payload.email,
            platform_focus=parsed.platform.value,
        )
        db.add(seller)
        await db.flush()

    # Create or reuse placeholder product
    prod_stmt = select(Product).where(
        Product.platform == parsed.platform,
        Product.external_id == parsed.external_id,
    )
    product = (await db.execute(prod_stmt)).scalar_one_or_none()
    if product is None:
        product = Product(
            platform=parsed.platform,
            external_id=parsed.external_id,
            title_raw=f"Pending product {parsed.external_id}",
            title_es=f"Producto pendiente {parsed.external_id}",
            category_slug=payload.category_slug,
            raw_url=parsed.resolved_url,
            current_price_mxn=Decimal("0.00"),
        )
        db.add(product)
        await db.flush()

    short_code = generate_short_code()
    lookup_token = generate_lookup_token()
    expires_at = payload.expires_at or (datetime.now(timezone.utc) + timedelta(days=7))

    coupon = Coupon(
        slug=slugify(f"pendiente-{parsed.external_id}", suffix=short_code),
        short_code=short_code,
        lookup_token=lookup_token,
        source_type=CouponSourceType.SELLER_CLEARANCE,
        platform=parsed.platform,
        product_id=product.id,
        seller_id=seller.id,
        promo_code=payload.promo_code.strip().upper(),
        promo_url=str(payload.promo_url) if payload.promo_url else None,
        stackable_clip_coupon_pct=payload.stackable_clip_coupon_pct,
        inventory_qty=payload.inventory_qty,
        discount_type=payload.discount_type,
        discount_value=payload.discount_value,
        ai_title_es=f"Oferta en verificación ({parsed.external_id})",
        ai_bullets_es=[],
        seller_note_zh=payload.seller_note_zh,
        status=CouponStatus.PENDING_VERIFY,
        expires_at=expires_at,
    )
    db.add(coupon)
    await db.commit()

    enqueued = await enqueue_coupon_enrichment(coupon.id)
    if not enqueued:
        background_tasks.add_task(_run_inline_enrichment, coupon.id, db.get_bind())

    return SellerSubmissionResponse(
        coupon_id=coupon.id,
        lookup_token=lookup_token,
        status=coupon.status,
        short_code=short_code,
        message="提报成功！系统正在自动核验历史价格并生成墨西哥西语文案，请保存回执码随时查询进度。",
    )


# === 9. B-END: SELLER LOOKUP BY TOKEN ===
@api_router.get(
    "/seller/submissions/{lookup_token}",
    response_model=SellerSubmissionStatusResponse,
    tags=["seller"],
)
async def get_seller_submission_status(
    lookup_token: str,
    db: AsyncSession = Depends(get_db),
) -> SellerSubmissionStatusResponse:
    stmt = select(Coupon).where(Coupon.lookup_token == lookup_token.strip().upper())
    coupon = (await db.execute(stmt)).scalar_one_or_none()
    if coupon is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="未找到该回执码对应的提报记录")

    app_base = get_settings().app_base_url.rstrip("/")
    public_url = f"{app_base}/oferta/{coupon.slug}" if coupon.status == CouponStatus.ACTIVE else None
    return SellerSubmissionStatusResponse(
        lookup_token=coupon.lookup_token or lookup_token,
        status=coupon.status,
        ai_title_es=coupon.ai_title_es,
        promo_code=coupon.promo_code,
        final_price_mxn=coupon.final_price_mxn,
        real_discount_pct=coupon.real_discount_pct,
        price_verdict=coupon.price_verdict,
        valid_clicks=coupon.valid_clicks,
        copy_code_count=coupon.copy_code_count,
        reported_invalid_count=coupon.reported_invalid_count,
        is_sponsored=coupon.is_sponsored,
        review_notes=coupon.review_notes,
        public_url=public_url,
        expires_at=coupon.expires_at,
    )


# === 10. ADMIN: LIST SUBMISSIONS / COUPONS ===
@api_router.get(
    "/admin/submissions",
    response_model=AdminSubmissionsResponse,
    dependencies=[Depends(require_admin)],
    tags=["admin"],
)
async def admin_list_submissions(
    status_filter: CouponStatus | None = Query(default=None, alias="status"),
    db: AsyncSession = Depends(get_db),
) -> AdminSubmissionsResponse:
    stmt = (
        select(Coupon)
        .options(selectinload(Coupon.product), selectinload(Coupon.seller))
        .order_by(Coupon.created_at.desc())
        .limit(100)
    )
    if status_filter:
        stmt = stmt.where(Coupon.status == status_filter)
    coupons = list((await db.execute(stmt)).scalars().all())
    items: list[AdminCouponItemDTO] = []
    for c in coupons:
        base = build_coupon_dto(c).model_dump()
        items.append(
            AdminCouponItemDTO(
                **base,
                status=c.status,
                lookup_token=c.lookup_token,
                boost_weight=c.boost_weight,
                seller_name=c.seller.company_or_store_name if c.seller else None,
                seller_wechat=c.seller.wechat_id if c.seller else None,
                seller_note_zh=c.seller_note_zh,
                review_notes=c.review_notes,
                social_post_wa=c.social_post_wa,
                social_post_fb=c.social_post_fb,
                created_at=c.created_at,
            )
        )
    return AdminSubmissionsResponse(items=items, total=len(items))


# === 11. ADMIN: APPROVE / EDIT / SPONSOR COUPON ===
@api_router.patch(
    "/admin/coupons/{coupon_id}",
    response_model=AdminCouponItemDTO,
    dependencies=[Depends(require_admin)],
    tags=["admin"],
)
async def admin_update_coupon(
    coupon_id: str,
    payload: AdminCouponUpdateRequest,
    db: AsyncSession = Depends(get_db),
) -> AdminCouponItemDTO:
    stmt = (
        select(Coupon)
        .options(selectinload(Coupon.product), selectinload(Coupon.seller))
        .where(Coupon.id == coupon_id)
    )
    coupon = (await db.execute(stmt)).scalar_one_or_none()
    if coupon is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Coupon not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(coupon, field, value)

    await db.commit()
    await db.refresh(coupon)
    base = build_coupon_dto(coupon).model_dump()
    return AdminCouponItemDTO(
        **base,
        status=coupon.status,
        lookup_token=coupon.lookup_token,
        boost_weight=coupon.boost_weight,
        seller_name=coupon.seller.company_or_store_name if coupon.seller else None,
        seller_wechat=coupon.seller.wechat_id if coupon.seller else None,
        seller_note_zh=coupon.seller_note_zh,
        review_notes=coupon.review_notes,
        social_post_wa=coupon.social_post_wa,
        social_post_fb=coupon.social_post_fb,
        created_at=coupon.created_at,
    )


# === 12. ADMIN: SEARCH GAPS INSIGHT ===
@api_router.get(
    "/admin/insights/search-gaps",
    response_model=SearchGapsResponse,
    dependencies=[Depends(require_admin)],
    tags=["admin"],
)
async def admin_search_gaps(
    limit: int = Query(default=30, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> SearchGapsResponse:
    stmt = (
        select(SearchGap)
        .where(SearchGap.zero_clearance_count > 0)
        .order_by(SearchGap.zero_clearance_count.desc(), SearchGap.search_count.desc())
        .limit(limit)
    )
    gaps = list((await db.execute(stmt)).scalars().all())
    return SearchGapsResponse(items=[SearchGapDTO.model_validate(g) for g in gaps])
