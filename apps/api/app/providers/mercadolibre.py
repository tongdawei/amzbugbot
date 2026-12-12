from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

import httpx

from app.core.config import get_settings
from app.core.redis import get_cache
from app.models.entities import Platform
from app.providers.base import HistoricalPoint, ProductData


def append_ml_affiliate(url: str, affiliate_tag: str) -> str:
    if not affiliate_tag:
        return url
    parsed = urlparse(url)
    params = dict(parse_qsl(parsed.query, keep_blank_values=True))
    params.setdefault("matt_tool", affiliate_tag)
    return urlunparse(parsed._replace(query=urlencode(params)))


class MockMLProvider:
    """Deterministic Mercado Libre MX provider for local development & tests."""

    def __init__(self, affiliate_tag: str) -> None:
        self.affiliate_tag = affiliate_tag

    async def fetch_by_id(self, external_id: str) -> ProductData | None:
        mlm_id = external_id.upper()
        now = datetime.now(timezone.utc)
        price = Decimal("849.00")
        return ProductData(
            platform=Platform.MERCADOLIBRE_MX,
            external_id=mlm_id,
            title_raw=f"Producto Full Mercado Libre México ({mlm_id})",
            title_es=f"Audífonos Inalámbricos Bluetooth 5.3 Envío Full ({mlm_id})",
            raw_url=f"https://articulo.mercadolibre.com.mx/{mlm_id}",
            current_price_mxn=price,
            list_price_mxn=Decimal("999.00"),
            avg_30d_price_mxn=Decimal("880.00"),
            lowest_90d_price_mxn=Decimal("789.00"),
            brand="SoundCoreMX",
            category_slug="tecnologia",
            image_url="https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=600",
            rating=Decimal("4.7"),
            review_count=318,
            is_local_warehouse=True,
            msi_months=12,
            history=[
                HistoricalPoint(Decimal("920.00"), now - timedelta(days=30), "ml_api"),
                HistoricalPoint(price, now, "ml_api"),
            ],
        )

    async def search(self, query: str, limit: int = 6) -> list[ProductData]:
        q_clean = query.strip() or "Producto"
        now = datetime.now(timezone.utc)
        return [
            ProductData(
                platform=Platform.MERCADOLIBRE_MX,
                external_id=f"MLM{abs(hash(q_clean)) % 100000000:08d}",
                title_raw=f"{q_clean.title()} Original Envío Full",
                title_es=f"{q_clean.title()} — Envío Full y 6 MSI",
                raw_url=f"https://listado.mercadolibre.com.mx/{q_clean.replace(' ', '-')}",
                current_price_mxn=Decimal("619.00"),
                list_price_mxn=Decimal("849.00"),
                avg_30d_price_mxn=Decimal("679.00"),
                lowest_90d_price_mxn=Decimal("589.00"),
                brand="MLTopMX",
                category_slug="tecnologia",
                image_url="https://images.unsplash.com/photo-1546435770-a3e426bf472b?w=600",
                rating=Decimal("4.7"),
                review_count=195,
                is_local_warehouse=True,
                msi_months=6,
                history=[HistoricalPoint(Decimal("619.00"), now, "ml_api")],
            )
        ][:limit]

    def build_affiliate_url(self, raw_url: str, promo_url: str | None = None) -> str:
        return append_ml_affiliate(promo_url or raw_url, self.affiliate_tag)


class OfficialMLProvider:
    """Mercado Libre MX official API provider (OAuth2 client credentials)."""

    API_BASE = "https://api.mercadolibre.com"

    def __init__(self, client_id: str, client_secret: str, affiliate_tag: str) -> None:
        self.client_id = client_id
        self.client_secret = client_secret
        self.affiliate_tag = affiliate_tag

    async def _get_token(self) -> str | None:
        if not self.client_id or not self.client_secret:
            return None
        cache = get_cache()
        cached = await cache.get_json("ml:oauth:token")
        if cached and cached.get("access_token"):
            return cached["access_token"]
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                f"{self.API_BASE}/oauth/token",
                data={
                    "grant_type": "client_credentials",
                    "client_id": self.client_id,
                    "client_secret": self.client_secret,
                },
            )
            resp.raise_for_status()
            data = resp.json()
        token = data["access_token"]
        ttl = max(60, int(data.get("expires_in", 21600)) - 120)
        await cache.set_json("ml:oauth:token", {"access_token": token}, ttl_seconds=ttl)
        return token

    async def fetch_by_id(self, external_id: str) -> ProductData | None:
        token = await self._get_token()
        if not token:
            return await MockMLProvider(self.affiliate_tag).fetch_by_id(external_id)
        mlm_id = external_id.upper().replace("-", "")
        headers = {"Authorization": f"Bearer {token}"}
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(f"{self.API_BASE}/items/{mlm_id}", headers=headers)
            if resp.status_code == 404:
                return None
            resp.raise_for_status()
            item = resp.json()

        price = Decimal(str(item.get("price", 0))).quantize(Decimal("0.01"))
        orig = item.get("original_price")
        list_price = Decimal(str(orig)).quantize(Decimal("0.01")) if orig else None
        shipping = item.get("shipping") or {}
        is_full = shipping.get("logistic_type") == "fulfillment"
        pictures = item.get("pictures") or []
        image_url = pictures[0].get("secure_url") if pictures else item.get("thumbnail")
        return ProductData(
            platform=Platform.MERCADOLIBRE_MX,
            external_id=mlm_id,
            title_raw=item.get("title", mlm_id),
            title_es=item.get("title", mlm_id),
            raw_url=item.get("permalink") or f"https://articulo.mercadolibre.com.mx/{mlm_id}",
            current_price_mxn=price,
            list_price_mxn=list_price,
            image_url=image_url,
            is_local_warehouse=is_full,
            history=[HistoricalPoint(price, datetime.now(timezone.utc), "ml_api")],
        )

    async def search(self, query: str, limit: int = 6) -> list[ProductData]:
        token = await self._get_token()
        if not token:
            return await MockMLProvider(self.affiliate_tag).search(query, limit)
        headers = {"Authorization": f"Bearer {token}"}
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(
                f"{self.API_BASE}/sites/MLM/search",
                headers=headers,
                params={"q": query, "limit": limit},
            )
            if resp.status_code in (401, 403):
                return []
            resp.raise_for_status()
            payload = resp.json()

        items: list[ProductData] = []
        for row in (payload.get("results") or [])[:limit]:
            price = Decimal(str(row.get("price", 0))).quantize(Decimal("0.01"))
            orig = row.get("original_price")
            installments = row.get("installments") or {}
            msi = int(installments.get("quantity", 0)) if installments.get("rate") == 0 else 0
            items.append(
                ProductData(
                    platform=Platform.MERCADOLIBRE_MX,
                    external_id=str(row.get("id", "")),
                    title_raw=row.get("title", ""),
                    title_es=row.get("title", ""),
                    raw_url=row.get("permalink", ""),
                    current_price_mxn=price,
                    list_price_mxn=Decimal(str(orig)).quantize(Decimal("0.01")) if orig else None,
                    image_url=row.get("thumbnail"),
                    is_local_warehouse=(row.get("shipping") or {}).get("logistic_type") == "fulfillment",
                    msi_months=msi,
                )
            )
        return items

    def build_affiliate_url(self, raw_url: str, promo_url: str | None = None) -> str:
        return append_ml_affiliate(promo_url or raw_url, self.affiliate_tag)


def get_ml_provider():
    settings = get_settings()
    if settings.ml_provider == "official":
        return OfficialMLProvider(
            client_id=settings.ml_client_id,
            client_secret=settings.ml_client_secret,
            affiliate_tag=settings.ml_affiliate_tag,
        )
    return MockMLProvider(settings.ml_affiliate_tag)
