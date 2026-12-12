from __future__ import annotations

import enum
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_uuid() -> str:
    return str(uuid.uuid4())


class Platform(str, enum.Enum):
    AMAZON_MX = "amazon_mx"
    MERCADOLIBRE_MX = "mercadolibre_mx"


class CouponSourceType(str, enum.Enum):
    SELLER_CLEARANCE = "seller_clearance"
    PLATFORM_PUBLIC = "platform_public"
    BANK_PROMO = "bank_promo"


class DiscountType(str, enum.Enum):
    PERCENT = "percent"
    FIXED_MXN = "fixed_mxn"


class PriceVerdict(str, enum.Enum):
    HISTORICAL_LOW = "historical_low"
    GOOD_DEAL = "good_deal"
    NORMAL = "normal"
    INFLATED_WARNING = "inflated_warning"


class CouponStatus(str, enum.Enum):
    PENDING_VERIFY = "pending_verify"
    PENDING_REVIEW = "pending_review"
    ACTIVE = "active"
    EXPIRED = "expired"
    REJECTED = "rejected"


class SellerTrustTier(str, enum.Enum):
    NEW = "new"
    VERIFIED = "verified"
    VIP = "vip"


class Product(Base):
    __tablename__ = "products"
    __table_args__ = (
        UniqueConstraint("platform", "external_id", name="uq_products_platform_external_id"),
        Index("ix_products_category_slug", "category_slug"),
        Index("ix_products_gtin_ean", "gtin_ean"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    country_code: Mapped[str] = mapped_column(String(2), default="MX", nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="MXN", nullable=False)
    platform: Mapped[Platform] = mapped_column(
        SAEnum(Platform, values_callable=lambda x: [e.value for e in x]),
        nullable=False,
    )
    external_id: Mapped[str] = mapped_column(String(64), nullable=False)
    gtin_ean: Mapped[str | None] = mapped_column(String(32), nullable=True)

    title_raw: Mapped[str] = mapped_column(Text, nullable=False)
    title_es: Mapped[str] = mapped_column(Text, nullable=False)
    title_norm: Mapped[str] = mapped_column(Text, default="", nullable=False)
    brand: Mapped[str | None] = mapped_column(String(120), nullable=True)
    category_slug: Mapped[str] = mapped_column(String(64), default="tecnologia", nullable=False)
    image_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    raw_url: Mapped[str] = mapped_column(Text, nullable=False)

    current_price_mxn: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    list_price_mxn: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    avg_30d_price_mxn: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    lowest_90d_price_mxn: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)

    rating: Mapped[Decimal | None] = mapped_column(Numeric(3, 2), nullable=True)
    review_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_local_warehouse: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    msi_months: Mapped[int] = mapped_column(SmallInteger, default=0, nullable=False)

    price_updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    snapshots: Mapped[list[PriceSnapshot]] = relationship(
        back_populates="product", cascade="all, delete-orphan"
    )
    coupons: Mapped[list[Coupon]] = relationship(back_populates="product")


class PriceSnapshot(Base):
    __tablename__ = "price_snapshots"
    __table_args__ = (
        Index("ix_price_snapshots_product_recorded", "product_id", "recorded_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    product_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("products.id", ondelete="CASCADE"), nullable=False
    )
    price_mxn: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    source: Mapped[str] = mapped_column(String(32), default="keepa", nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    product: Mapped[Product] = relationship(back_populates="snapshots")


class Seller(Base):
    __tablename__ = "sellers"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    company_or_store_name: Mapped[str] = mapped_column(String(160), nullable=False)
    wechat_id: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    email: Mapped[str | None] = mapped_column(String(160), nullable=True)
    platform_focus: Mapped[str] = mapped_column(String(32), default="amazon_mx", nullable=False)
    trust_tier: Mapped[SellerTrustTier] = mapped_column(
        SAEnum(SellerTrustTier, values_callable=lambda x: [e.value for e in x]),
        default=SellerTrustTier.NEW,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )

    coupons: Mapped[list[Coupon]] = relationship(back_populates="seller")


class Coupon(Base):
    __tablename__ = "coupons"
    __table_args__ = (
        Index("ix_coupons_status_source", "status", "source_type"),
        Index("ix_coupons_expires_at", "expires_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=new_uuid)
    country_code: Mapped[str] = mapped_column(String(2), default="MX", nullable=False)
    slug: Mapped[str] = mapped_column(String(180), unique=True, nullable=False)
    short_code: Mapped[str] = mapped_column(String(16), unique=True, nullable=False)
    lookup_token: Mapped[str | None] = mapped_column(String(24), unique=True, nullable=True)

    source_type: Mapped[CouponSourceType] = mapped_column(
        SAEnum(CouponSourceType, values_callable=lambda x: [e.value for e in x]),
        default=CouponSourceType.SELLER_CLEARANCE,
        nullable=False,
    )
    platform: Mapped[Platform] = mapped_column(
        SAEnum(Platform, values_callable=lambda x: [e.value for e in x]),
        nullable=False,
    )
    product_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("products.id", ondelete="SET NULL"), nullable=True
    )
    seller_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("sellers.id", ondelete="SET NULL"), nullable=True
    )

    promo_code: Mapped[str | None] = mapped_column(String(64), nullable=True)
    promo_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    stackable_clip_coupon_pct: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    min_spend_mxn: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    bank_name: Mapped[str | None] = mapped_column(String(64), nullable=True)
    inventory_qty: Mapped[int | None] = mapped_column(Integer, nullable=True)

    discount_type: Mapped[DiscountType] = mapped_column(
        SAEnum(DiscountType, values_callable=lambda x: [e.value for e in x]),
        default=DiscountType.PERCENT,
        nullable=False,
    )
    discount_value: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    final_price_mxn: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    real_discount_pct: Mapped[Decimal] = mapped_column(
        Numeric(5, 2), default=Decimal("0.00"), nullable=False
    )
    price_verdict: Mapped[PriceVerdict] = mapped_column(
        SAEnum(PriceVerdict, values_callable=lambda x: [e.value for e in x]),
        default=PriceVerdict.NORMAL,
        nullable=False,
    )

    ai_title_es: Mapped[str] = mapped_column(Text, nullable=False)
    ai_bullets_es: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)
    social_post_wa: Mapped[str | None] = mapped_column(Text, nullable=True)
    social_post_fb: Mapped[str | None] = mapped_column(Text, nullable=True)
    seller_note_zh: Mapped[str | None] = mapped_column(Text, nullable=True)
    review_notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[CouponStatus] = mapped_column(
        SAEnum(CouponStatus, values_callable=lambda x: [e.value for e in x]),
        default=CouponStatus.PENDING_VERIFY,
        nullable=False,
    )
    is_sponsored: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    boost_weight: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    valid_clicks: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    copy_code_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reported_valid_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    reported_invalid_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    starts_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_verified_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False
    )

    product: Mapped[Product | None] = relationship(back_populates="coupons")
    seller: Mapped[Seller | None] = relationship(back_populates="coupons")


class OutboundClick(Base):
    __tablename__ = "outbound_clicks"
    __table_args__ = (Index("ix_outbound_clicks_coupon_created", "coupon_id", "created_at"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    coupon_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("coupons.id", ondelete="SET NULL"), nullable=True
    )
    product_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("products.id", ondelete="SET NULL"), nullable=True
    )
    event_type: Mapped[str] = mapped_column(String(32), nullable=False)
    referrer_channel: Mapped[str] = mapped_column(String(32), default="web", nullable=False)
    ip_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    user_agent_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )


class SearchGap(Base):
    __tablename__ = "search_gaps"

    normalized_query: Mapped[str] = mapped_column(String(160), primary_key=True)
    search_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    zero_clearance_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    last_searched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, nullable=False
    )
