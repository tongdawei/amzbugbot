from __future__ import annotations

import re
from dataclasses import dataclass
from urllib.parse import urlparse

import httpx

from app.models.entities import Platform

ASIN_PATTERNS = [
    re.compile(r"/(?:dp|gp/product|gp/aw/d|exec/obidos/ASIN)/([A-Z0-9]{10})(?:[/?#]|$)", re.IGNORECASE),
    re.compile(r"[?&]asin=([A-Z0-9]{10})(?:&|$)", re.IGNORECASE),
]
MLM_PATTERN = re.compile(r"(MLM)-?(\d{6,14})", re.IGNORECASE)
SHORT_LINK_HOSTS = {"amzn.to", "a.co", "mercadolibre.com", "meli.la"}


@dataclass(slots=True)
class ParsedMarketplaceUrl:
    platform: Platform
    external_id: str
    resolved_url: str


def parse_marketplace_url_sync(url: str) -> ParsedMarketplaceUrl | None:
    parsed = urlparse(url.strip())
    host = parsed.netloc.lower()

    if "amazon." in host:
        for pat in ASIN_PATTERNS:
            match = pat.search(url)
            if match:
                return ParsedMarketplaceUrl(
                    platform=Platform.AMAZON_MX,
                    external_id=match.group(1).upper(),
                    resolved_url=url,
                )

    if "mercadolibre." in host or "mercadolivre." in host:
        match = MLM_PATTERN.search(url)
        if match:
            mlm_id = f"MLM{match.group(2)}"
            return ParsedMarketplaceUrl(
                platform=Platform.MERCADOLIBRE_MX,
                external_id=mlm_id,
                resolved_url=url,
            )

    return None


async def resolve_and_parse_url(url: str) -> ParsedMarketplaceUrl | None:
    direct = parse_marketplace_url_sync(url)
    if direct:
        return direct

    host = urlparse(url.strip()).netloc.lower().lstrip("www.")
    if host in SHORT_LINK_HOSTS or "/sec/" in url:
        try:
            async with httpx.AsyncClient(follow_redirects=True, timeout=6.0) as client:
                resp = await client.head(url)
                resolved = str(resp.url)
                if resolved == url:
                    resp = await client.get(url)
                    resolved = str(resp.url)
                return parse_marketplace_url_sync(resolved)
        except Exception:
            return None
    return None
