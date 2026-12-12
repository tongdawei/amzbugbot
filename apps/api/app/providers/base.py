from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal
from typing import Protocol

from app.models.entities import Platform


@dataclass(slots=True)
class HistoricalPoint:
    price_mxn: Decimal
    recorded_at: datetime
    source: str


@dataclass(slots=True)
class ProductData:
    platform: Platform
    external_id: str
    title_raw: str
    title_es: str
    raw_url: str
    current_price_mxn: Decimal
    list_price_mxn: Decimal | None = None
    avg_30d_price_mxn: Decimal | None = None
    lowest_90d_price_mxn: Decimal | None = None
    brand: str | None = None
    gtin_ean: str | None = None
    category_slug: str = "tecnologia"
    image_url: str | None = None
    rating: Decimal | None = None
    review_count: int = 0
    is_local_warehouse: bool = True
    msi_months: int = 0
    history: list[HistoricalPoint] = field(default_factory=list)


@dataclass(slots=True)
class CopywritingResult:
    ai_title_es: str
    ai_bullets_es: list[str]
    social_post_wa: str
    social_post_fb: str


class MarketplaceProvider(Protocol):
    async def fetch_by_id(self, external_id: str) -> ProductData | None: ...
    async def search(self, query: str, limit: int = 8) -> list[ProductData]: ...
    def build_affiliate_url(self, raw_url: str, promo_url: str | None = None) -> str: ...


class CopywritingProvider(Protocol):
    async def generate_deal_copy(
        self,
        *,
        title: str,
        platform: Platform,
        original_price_mxn: Decimal,
        final_price_mxn: Decimal,
        real_discount_pct: Decimal,
        promo_code: str | None,
        go_url: str,
        pwa_url: str,
        seller_note_zh: str | None = None,
        is_local_warehouse: bool = True,
        msi_months: int = 0,
    ) -> CopywritingResult: ...
