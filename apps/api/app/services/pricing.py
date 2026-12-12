from __future__ import annotations

import re
import unicodedata
from datetime import datetime, timezone
from decimal import Decimal

from app.models.entities import DiscountType, PriceVerdict


def normalize_spanish_text(text: str) -> str:
    decomposed = unicodedata.normalize("NFKD", text.strip().lower())
    without_accents = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    cleaned = re.sub(r"[^a-z0-9\s-]", " ", without_accents)
    return re.sub(r"\s+", " ", cleaned).strip()


def slugify(text: str, suffix: str = "") -> str:
    base = normalize_spanish_text(text).replace(" ", "-")
    base = re.sub(r"-+", "-", base).strip("-")[:110] or "oferta-mx"
    return f"{base}-{suffix.lower()}" if suffix else base


def compute_final_price(
    current_price_mxn: Decimal,
    discount_type: DiscountType,
    discount_value: Decimal,
    stackable_clip_coupon_pct: int = 0,
) -> Decimal:
    price = current_price_mxn
    if stackable_clip_coupon_pct > 0:
        price = price * (Decimal(100 - min(stackable_clip_coupon_pct, 80)) / Decimal(100))

    if discount_type == DiscountType.PERCENT:
        pct = min(max(discount_value, Decimal("0")), Decimal("95"))
        final = price * (Decimal(100) - pct) / Decimal(100)
    else:
        final = max(Decimal("1.00"), price - discount_value)

    return max(Decimal("1.00"), final).quantize(Decimal("0.01"))


def evaluate_price_verdict(
    *,
    current_price_mxn: Decimal,
    final_price_mxn: Decimal,
    avg_30d_price_mxn: Decimal | None,
    lowest_90d_price_mxn: Decimal | None,
) -> tuple[PriceVerdict, Decimal]:
    """Return (verdict, real_discount_pct) based on historical 30d average and 90d low."""
    base_price = avg_30d_price_mxn if (avg_30d_price_mxn and avg_30d_price_mxn > 0) else current_price_mxn
    if base_price > 0:
        real_discount = max(
            Decimal("0.00"),
            ((base_price - final_price_mxn) / base_price * Decimal(100)).quantize(Decimal("0.01")),
        )
    else:
        real_discount = Decimal("0.00")

    if avg_30d_price_mxn and avg_30d_price_mxn > 0 and current_price_mxn > avg_30d_price_mxn * Decimal("1.15"):
        return PriceVerdict.INFLATED_WARNING, real_discount

    if lowest_90d_price_mxn and lowest_90d_price_mxn > 0 and final_price_mxn <= lowest_90d_price_mxn * Decimal("1.03"):
        return PriceVerdict.HISTORICAL_LOW, real_discount

    if avg_30d_price_mxn and avg_30d_price_mxn > 0 and final_price_mxn <= avg_30d_price_mxn * Decimal("0.85"):
        return PriceVerdict.GOOD_DEAL, real_discount

    return PriceVerdict.NORMAL, real_discount


def verdict_message_es(verdict: PriceVerdict) -> str:
    messages = {
        PriceVerdict.HISTORICAL_LOW: "🟢 ¡Precio mínimo histórico! Está en o debajo del mínimo de los últimos 90 días.",
        PriceVerdict.GOOD_DEAL: "🟢 Buena oferta verificada: está más de 15% debajo del promedio de los últimos 30 días.",
        PriceVerdict.NORMAL: "🟡 Precio habitual: coincide con el promedio reciente de los últimos 30 días.",
        PriceVerdict.INFLATED_WARNING: "🔴 Alerta de precio inflado: el precio base subió más de 15% frente al promedio de 30 días.",
    }
    return messages[verdict]


def compute_clearance_score(
    *,
    real_discount_pct: Decimal,
    rating: Decimal | None,
    created_at: datetime,
    boost_weight: int = 0,
) -> float:
    rating_score = float(rating or Decimal("4.0")) * 20.0
    now = datetime.now(timezone.utc)
    created_utc = created_at if created_at.tzinfo else created_at.replace(tzinfo=timezone.utc)
    age_hours = max(0.0, (now - created_utc).total_seconds() / 3600.0)
    freshness = max(0.0, 100.0 - age_hours * 1.5)
    return round(
        0.45 * float(real_discount_pct)
        + 0.25 * rating_score
        + 0.15 * freshness
        + float(boost_weight),
        2,
    )
