from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl

from app.models.entities import (
    CouponSourceType,
    CouponStatus,
    DiscountType,
    Platform,
    PriceVerdict,
)


class PricePointDTO(BaseModel):
    price_mxn: Decimal
    recorded_at: datetime
    source: str


class ProductSummaryDTO(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    platform: Platform
    external_id: str
    title_es: str
    brand: str | None = None
    category_slug: str
    image_url: str | None = None
    raw_url: str
    current_price_mxn: Decimal
    list_price_mxn: Decimal | None = None
    avg_30d_price_mxn: Decimal | None = None
    lowest_90d_price_mxn: Decimal | None = None
    rating: Decimal | None = None
    review_count: int = 0
    is_local_warehouse: bool = True
    msi_months: int = 0
    price_updated_at: datetime
    affiliate_url: str | None = None


class CouponCardDTO(BaseModel):
    id: str
    slug: str
    short_code: str
    source_type: CouponSourceType
    platform: Platform
    promo_code: str | None = None
    stackable_clip_coupon_pct: int = 0
    min_spend_mxn: Decimal | None = None
    bank_name: str | None = None
    discount_type: DiscountType
    discount_value: Decimal
    final_price_mxn: Decimal | None = None
    real_discount_pct: Decimal
    price_verdict: PriceVerdict
    ai_title_es: str
    ai_bullets_es: list[str] = Field(default_factory=list)
    is_sponsored: bool = False
    valid_clicks: int = 0
    copy_code_count: int = 0
    reported_valid_count: int = 0
    reported_invalid_count: int = 0
    expires_at: datetime | None = None
    go_url: str
    product: ProductSummaryDTO | None = None


class DealsListResponse(BaseModel):
    items: list[CouponCardDTO]
    total: int
    page: int
    page_size: int


class DealDetailResponse(BaseModel):
    coupon: CouponCardDTO
    price_history: list[PricePointDTO]
    alternatives: list[CouponCardDTO]


class SearchResponse(BaseModel):
    query: str
    normalized_query: str
    clearance_coupons: list[CouponCardDTO]
    platform_products: list[ProductSummaryDTO]
    public_promos: list[CouponCardDTO]
    cached: bool = False


class CheckUrlRequest(BaseModel):
    url: HttpUrl


class CheckUrlResponse(BaseModel):
    platform: Platform
    external_id: str
    product: ProductSummaryDTO
    price_verdict: PriceVerdict
    verdict_message_es: str
    price_history: list[PricePointDTO]
    cross_platform_matches: list[ProductSummaryDTO]
    clearance_alternatives: list[CouponCardDTO]
    public_promos: list[CouponCardDTO]


class FeedbackRequest(BaseModel):
    vote: Literal["valid", "invalid"]


class FeedbackResponse(BaseModel):
    coupon_id: str
    reported_valid_count: int
    reported_invalid_count: int
    status: CouponStatus


class CopyEventRequest(BaseModel):
    coupon_id: str
    referrer_channel: str = "web"


class SellerSubmissionRequest(BaseModel):
    company_or_store_name: str = Field(..., min_length=1, max_length=160)
    wechat_id: str = Field(..., min_length=2, max_length=80)
    email: str | None = Field(default=None, max_length=160)
    product_url: HttpUrl
    promo_code: str = Field(..., min_length=2, max_length=64)
    promo_url: HttpUrl | None = None
    discount_type: DiscountType = DiscountType.PERCENT
    discount_value: Decimal = Field(..., gt=0, le=95000)
    stackable_clip_coupon_pct: int = Field(default=0, ge=0, le=80)
    inventory_qty: int | None = Field(default=None, ge=1, le=100000)
    expires_at: datetime | None = None
    category_slug: str = Field(default="tecnologia", max_length=64)
    seller_note_zh: str | None = Field(default=None, max_length=1000)


class SellerSubmissionResponse(BaseModel):
    coupon_id: str
    lookup_token: str
    status: CouponStatus
    short_code: str
    message: str


class SellerSubmissionStatusResponse(BaseModel):
    lookup_token: str
    status: CouponStatus
    ai_title_es: str
    promo_code: str | None = None
    final_price_mxn: Decimal | None = None
    real_discount_pct: Decimal
    price_verdict: PriceVerdict
    valid_clicks: int
    copy_code_count: int
    reported_invalid_count: int
    is_sponsored: bool
    review_notes: str | None = None
    public_url: str | None = None
    expires_at: datetime | None = None


class AdminCouponItemDTO(CouponCardDTO):
    status: CouponStatus
    lookup_token: str | None = None
    boost_weight: int = 0
    seller_name: str | None = None
    seller_wechat: str | None = None
    seller_note_zh: str | None = None
    review_notes: str | None = None
    social_post_wa: str | None = None
    social_post_fb: str | None = None
    created_at: datetime


class AdminSubmissionsResponse(BaseModel):
    items: list[AdminCouponItemDTO]
    total: int


class AdminCouponUpdateRequest(BaseModel):
    status: CouponStatus | None = None
    ai_title_es: str | None = None
    ai_bullets_es: list[str] | None = None
    social_post_wa: str | None = None
    social_post_fb: str | None = None
    is_sponsored: bool | None = None
    boost_weight: int | None = Field(default=None, ge=0, le=100)
    review_notes: str | None = None


class SearchGapDTO(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    normalized_query: str
    search_count: int
    zero_clearance_count: int
    last_searched_at: datetime


class SearchGapsResponse(BaseModel):
    items: list[SearchGapDTO]
