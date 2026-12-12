from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

import httpx

from app.core.config import get_settings
from app.core.redis import get_cache
from app.models.entities import Platform
from app.providers.base import HistoricalPoint, ProductData

# Keepa time epoch: 2011-01-01T00:00:00Z in minutes
KEEPA_EPOCH = datetime(2011, 1, 1, tzinfo=timezone.utc)
KEEPA_DOMAIN_MX = 11


def append_amazon_tag(url: str, tag: str) -> str:
    if not tag:
        return url
    parsed = urlparse(url)
    params = dict(parse_qsl(parsed.query, keep_blank_values=True))
    params["tag"] = tag
    return urlunparse(parsed._replace(query=urlencode(params)))


def _keepa_minutes_to_dt(minutes: int) -> datetime:
    return KEEPA_EPOCH + timedelta(minutes=minutes)


def _keepa_price_to_mxn(value: int | None) -> Decimal | None:
    if value is None or value <= 0:
        return None
    return (Decimal(value) / Decimal(100)).quantize(Decimal("0.01"))


class MockAmazonProvider:
    """Deterministic local provider for development and automated tests."""

    def __init__(self, associate_tag: str) -> None:
        self.associate_tag = associate_tag

    async def fetch_by_id(self, external_id: str) -> ProductData | None:
        asin = external_id.upper()
        now = datetime.now(timezone.utc)
        base_price = Decimal("899.00")
        history = [
            HistoricalPoint(Decimal("949.00"), now - timedelta(days=60), "keepa"),
            HistoricalPoint(Decimal("899.00"), now - timedelta(days=30), "keepa"),
            HistoricalPoint(Decimal("799.00"), now - timedelta(days=14), "keepa"),
            HistoricalPoint(base_price, now - timedelta(days=1), "keepa"),
        ]
        return ProductData(
            platform=Platform.AMAZON_MX,
            external_id=asin,
            title_raw=f"Audífonos Bluetooth ANC Carga Rápida USB-C ({asin})",
            title_es=f"Audífonos Bluetooth con Cancelación de Ruido ANC Carga Rápida ({asin})",
            raw_url=f"https://www.amazon.com.mx/dp/{asin}",
            current_price_mxn=base_price,
            list_price_mxn=Decimal("1099.00"),
            avg_30d_price_mxn=Decimal("879.00"),
            lowest_90d_price_mxn=Decimal("749.00"),
            brand="SoundCoreMX",
            category_slug="tecnologia",
            image_url="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600",
            rating=Decimal("4.6"),
            review_count=412,
            is_local_warehouse=True,
            msi_months=6,
            history=history,
        )

    async def search(self, query: str, limit: int = 6) -> list[ProductData]:
        q_clean = query.strip() or "Gadget"
        now = datetime.now(timezone.utc)
        return [
            ProductData(
                platform=Platform.AMAZON_MX,
                external_id=f"B0MX{abs(hash(q_clean)) % 1000000:06d}",
                title_raw=f"{q_clean.title()} Pro Versión México Prime",
                title_es=f"{q_clean.title()} Pro — Envío Prime México",
                raw_url=f"https://www.amazon.com.mx/s?k={q_clean.replace(' ', '+')}",
                current_price_mxn=Decimal("649.00"),
                list_price_mxn=Decimal("899.00"),
                avg_30d_price_mxn=Decimal("699.00"),
                lowest_90d_price_mxn=Decimal("599.00"),
                brand="TechMX",
                category_slug="tecnologia",
                image_url="https://images.unsplash.com/photo-1583394838336-acd977736f90?w=600",
                rating=Decimal("4.5"),
                review_count=280,
                is_local_warehouse=True,
                msi_months=3,
                history=[HistoricalPoint(Decimal("649.00"), now, "keepa")],
            )
        ][:limit]

    def build_affiliate_url(self, raw_url: str, promo_url: str | None = None) -> str:
        return append_amazon_tag(promo_url or raw_url, self.associate_tag)


class KeepaAmazonProvider:
    """Amazon MX provider powered by Keepa API (domain=11) with Redis token awareness."""

    BASE_URL = "https://api.keepa.com"

    def __init__(self, api_key: str, associate_tag: str) -> None:
        self.api_key = api_key
        self.associate_tag = associate_tag

    async def fetch_by_id(self, external_id: str) -> ProductData | None:
        if not self.api_key:
            return await MockAmazonProvider(self.associate_tag).fetch_by_id(external_id)

        params = {
            "key": self.api_key,
            "domain": KEEPA_DOMAIN_MX,
            "asin": external_id.upper(),
            "stats": 90,
            "history": 1,
            "rating": 1,
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(f"{self.BASE_URL}/product", params=params)
            resp.raise_for_status()
            payload = resp.json()

        tokens_left = payload.get("tokensLeft")
        if tokens_left is not None:
            await get_cache().set_json("keepa:tokens_left", {"tokens": tokens_left}, ttl_seconds=120)

        products = payload.get("products") or []
        if not products:
            return None
        item = products[0]
        stats = item.get("stats") or {}
        current_arr = stats.get("current") or []
        avg30_arr = stats.get("avg30") or []
        min90_arr = stats.get("minInInterval") or []

        # Keepa CSV indices: 0 = Amazon, 1 = New 3P, 18 = BuyBox
        current_raw = (
            (current_arr[18] if len(current_arr) > 18 and current_arr[18] > 0 else None)
            or (current_arr[0] if len(current_arr) > 0 and current_arr[0] > 0 else None)
            or (current_arr[1] if len(current_arr) > 1 and current_arr[1] > 0 else None)
        )
        current_price = _keepa_price_to_mxn(current_raw) or Decimal("0.00")
        avg_30d = _keepa_price_to_mxn(avg30_arr[1] if len(avg30_arr) > 1 else None)
        lowest_90d = None
        if len(min90_arr) > 1 and isinstance(min90_arr[1], list) and len(min90_arr[1]) >= 2:
            lowest_90d = _keepa_price_to_mxn(min90_arr[1][1])

        rating_raw = current_arr[16] if len(current_arr) > 16 and current_arr[16] > 0 else None
        review_raw = current_arr[17] if len(current_arr) > 17 and current_arr[17] > 0 else 0
        rating = (Decimal(rating_raw) / Decimal(10)).quantize(Decimal("0.1")) if rating_raw else None

        images = (item.get("imagesCSV") or "").split(",")
        image_url = f"https://images-na.ssl-images-amazon.com/images/I/{images[0]}" if images and images[0] else None

        history: list[HistoricalPoint] = []
        csv_series = (item.get("csv") or [None, None])[1] or []
        # Keepa stores [time_min, price_cents, ...] pairs; keep latest 30 points
        pairs = list(zip(csv_series[0::2], csv_series[1::2]))[-30:]
        for ts_min, price_cents in pairs:
            px = _keepa_price_to_mxn(price_cents)
            if px is not None:
                history.append(HistoricalPoint(px, _keepa_minutes_to_dt(ts_min), "keepa"))

        title = item.get("title") or f"Producto Amazon MX ({external_id})"
        return ProductData(
            platform=Platform.AMAZON_MX,
            external_id=external_id.upper(),
            title_raw=title,
            title_es=title,
            raw_url=f"https://www.amazon.com.mx/dp/{external_id.upper()}",
            current_price_mxn=current_price,
            list_price_mxn=_keepa_price_to_mxn(current_arr[4] if len(current_arr) > 4 else None),
            avg_30d_price_mxn=avg_30d,
            lowest_90d_price_mxn=lowest_90d,
            brand=item.get("brand"),
            gtin_ean=(item.get("eanList") or [None])[0],
            image_url=image_url,
            rating=rating,
            review_count=int(review_raw or 0),
            is_local_warehouse=bool(item.get("availabilityAmazon", -1) >= 0 or item.get("isFBA")),
            history=history,
        )

    async def search(self, query: str, limit: int = 6) -> list[ProductData]:
        if not self.api_key:
            return await MockAmazonProvider(self.associate_tag).search(query, limit)

        params = {
            "key": self.api_key,
            "domain": KEEPA_DOMAIN_MX,
            "type": "product",
            "term": query,
            "page": 0,
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(f"{self.BASE_URL}/search", params=params)
            resp.raise_for_status()
            payload = resp.json()

        results: list[ProductData] = []
        for item in (payload.get("products") or [])[:limit]:
            asin = item.get("asin")
            if not asin:
                continue
            title = item.get("title") or asin
            images = (item.get("imagesCSV") or "").split(",")
            image_url = (
                f"https://images-na.ssl-images-amazon.com/images/I/{images[0]}"
                if images and images[0]
                else None
            )
            results.append(
                ProductData(
                    platform=Platform.AMAZON_MX,
                    external_id=asin,
                    title_raw=title,
                    title_es=title,
                    raw_url=f"https://www.amazon.com.mx/dp/{asin}",
                    current_price_mxn=Decimal("0.00"),
                    brand=item.get("brand"),
                    gtin_ean=(item.get("eanList") or [None])[0],
                    image_url=image_url,
                    is_local_warehouse=True,
                )
            )
        return results

    def build_affiliate_url(self, raw_url: str, promo_url: str | None = None) -> str:
        return append_amazon_tag(promo_url or raw_url, self.associate_tag)


class CreatorsApiAmazonProvider:
    """Amazon Creators API (LwA OAuth 2.0 v3.x) provider — switch on after 10 qualifying sales."""

    TOKEN_URL = "https://api.amazon.com/auth/o2/token"
    API_BASE = "https://creatorsapi.amazon/catalog/v1"

    def __init__(
        self,
        credential_id: str,
        credential_secret: str,
        associate_tag: str,
        keepa_fallback: KeepaAmazonProvider | None = None,
    ) -> None:
        self.credential_id = credential_id
        self.credential_secret = credential_secret
        self.associate_tag = associate_tag
        self.keepa_fallback = keepa_fallback

    async def _get_access_token(self) -> str:
        cache = get_cache()
        cached = await cache.get_json("amazon:creators:lwa_token")
        if cached and cached.get("access_token"):
            return cached["access_token"]

        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(
                self.TOKEN_URL,
                json={
                    "grant_type": "client_credentials",
                    "client_id": self.credential_id,
                    "client_secret": self.credential_secret,
                    "scope": "creatorsapi::default",
                },
            )
            resp.raise_for_status()
            data = resp.json()

        token = data["access_token"]
        expires_in = max(60, int(data.get("expires_in", 3600)) - 60)
        await cache.set_json("amazon:creators:lwa_token", {"access_token": token}, ttl_seconds=expires_in)
        return token

    async def fetch_by_id(self, external_id: str) -> ProductData | None:
        if not self.credential_id or not self.credential_secret:
            return await MockAmazonProvider(self.associate_tag).fetch_by_id(external_id)

        token = await self._get_access_token()
        headers = {
            "Authorization": f"Bearer {token}",
            "x-marketplace": "www.amazon.com.mx",
        }
        body = {
            "itemIds": [external_id.upper()],
            "partnerTag": self.associate_tag,
            "partnerType": "Associates",
            "marketplace": "www.amazon.com.mx",
            "resources": [
                "itemInfo.title",
                "itemInfo.byLineInfo",
                "images.primary.large",
                "offersV2.listings.price",
                "offersV2.listings.deliveryInfo",
            ],
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(f"{self.API_BASE}/getItems", headers=headers, json=body)
            resp.raise_for_status()
            payload = resp.json()

        items = (payload.get("itemsResult") or {}).get("items") or []
        if not items:
            return None
        item = items[0]
        title = ((item.get("itemInfo") or {}).get("title") or {}).get("displayValue") or external_id
        listing = (((item.get("offersV2") or {}).get("listings") or [{}])[0])
        amount = ((listing.get("price") or {}).get("money") or {}).get("amount", 0)
        price = Decimal(str(amount)).quantize(Decimal("0.01")) if amount else Decimal("0.00")
        image_url = (((item.get("images") or {}).get("primary") or {}).get("large") or {}).get("url")

        # Enrich with historical stats from Keepa if configured
        avg_30d = lowest_90d = None
        history: list[HistoricalPoint] = []
        if self.keepa_fallback and self.keepa_fallback.api_key:
            keepa_data = await self.keepa_fallback.fetch_by_id(external_id)
            if keepa_data:
                avg_30d = keepa_data.avg_30d_price_mxn
                lowest_90d = keepa_data.lowest_90d_price_mxn
                history = keepa_data.history

        return ProductData(
            platform=Platform.AMAZON_MX,
            external_id=external_id.upper(),
            title_raw=title,
            title_es=title,
            raw_url=item.get("detailPageURL") or f"https://www.amazon.com.mx/dp/{external_id.upper()}",
            current_price_mxn=price,
            avg_30d_price_mxn=avg_30d,
            lowest_90d_price_mxn=lowest_90d,
            image_url=image_url,
            is_local_warehouse=True,
            history=history,
        )

    async def search(self, query: str, limit: int = 6) -> list[ProductData]:
        if not self.credential_id or not self.credential_secret:
            return await MockAmazonProvider(self.associate_tag).search(query, limit)

        token = await self._get_access_token()
        headers = {
            "Authorization": f"Bearer {token}",
            "x-marketplace": "www.amazon.com.mx",
        }
        body = {
            "keywords": query,
            "itemCount": min(limit, 10),
            "partnerTag": self.associate_tag,
            "partnerType": "Associates",
            "marketplace": "www.amazon.com.mx",
            "resources": [
                "itemInfo.title",
                "images.primary.large",
                "offersV2.listings.price",
            ],
        }
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(f"{self.API_BASE}/searchItems", headers=headers, json=body)
            resp.raise_for_status()
            payload = resp.json()

        items = (payload.get("searchResult") or {}).get("items") or []
        results: list[ProductData] = []
        for item in items[:limit]:
            asin = item.get("asin")
            if not asin:
                continue
            title = ((item.get("itemInfo") or {}).get("title") or {}).get("displayValue") or asin
            listing = (((item.get("offersV2") or {}).get("listings") or [{}])[0])
            amount = ((listing.get("price") or {}).get("money") or {}).get("amount", 0)
            price = Decimal(str(amount)).quantize(Decimal("0.01")) if amount else Decimal("0.00")
            image_url = (((item.get("images") or {}).get("primary") or {}).get("large") or {}).get("url")
            results.append(
                ProductData(
                    platform=Platform.AMAZON_MX,
                    external_id=asin,
                    title_raw=title,
                    title_es=title,
                    raw_url=item.get("detailPageURL") or f"https://www.amazon.com.mx/dp/{asin}",
                    current_price_mxn=price,
                    image_url=image_url,
                    is_local_warehouse=True,
                )
            )
        return results

    def build_affiliate_url(self, raw_url: str, promo_url: str | None = None) -> str:
        return append_amazon_tag(promo_url or raw_url, self.associate_tag)


def get_amazon_provider():
    settings = get_settings()
    if settings.amazon_provider == "creators_api":
        keepa = (
            KeepaAmazonProvider(settings.keepa_api_key, settings.amazon_mx_associate_tag)
            if settings.keepa_api_key
            else None
        )
        return CreatorsApiAmazonProvider(
            credential_id=settings.amazon_creators_credential_id,
            credential_secret=settings.amazon_creators_credential_secret,
            associate_tag=settings.amazon_mx_associate_tag,
            keepa_fallback=keepa,
        )
    if settings.amazon_provider == "keepa":
        return KeepaAmazonProvider(settings.keepa_api_key, settings.amazon_mx_associate_tag)
    return MockAmazonProvider(settings.amazon_mx_associate_tag)
