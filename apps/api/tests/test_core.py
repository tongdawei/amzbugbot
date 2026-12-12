from decimal import Decimal

from app.models.entities import DiscountType, Platform, PriceVerdict
from app.services.pricing import (
    compute_final_price,
    evaluate_price_verdict,
    normalize_spanish_text,
)
from app.services.url_parser import parse_marketplace_url_sync


def test_parse_amazon_mx_and_ml_urls():
    amz = parse_marketplace_url_sync("https://www.amazon.com.mx/dp/B0D3MXANC1/ref=sr_1_1?th=1")
    assert amz is not None
    assert amz.platform == Platform.AMAZON_MX
    assert amz.external_id == "B0D3MXANC1"

    ml = parse_marketplace_url_sync(
        "https://articulo.mercadolibre.com.mx/MLM-2188901234-cargador-gan-65w-_JM"
    )
    assert ml is not None
    assert ml.platform == Platform.MERCADOLIBRE_MX
    assert ml.external_id == "MLM2188901234"

    bad = parse_marketplace_url_sync("https://example.com/item/123")
    assert bad is None


def test_compute_final_price_with_stackable_clip_coupon():
    # 1000 MXN -> 10% clip coupon (900) -> 50% promo code (450)
    final = compute_final_price(
        Decimal("1000.00"),
        DiscountType.PERCENT,
        Decimal("50"),
        stackable_clip_coupon_pct=10,
    )
    assert final == Decimal("450.00")


def test_price_verdict_detects_inflated_and_historical_low():
    verdict_inflated, _ = evaluate_price_verdict(
        current_price_mxn=Decimal("1200.00"),
        final_price_mxn=Decimal("900.00"),
        avg_30d_price_mxn=Decimal("1000.00"),
        lowest_90d_price_mxn=Decimal("850.00"),
    )
    assert verdict_inflated == PriceVerdict.INFLATED_WARNING

    verdict_low, real_pct = evaluate_price_verdict(
        current_price_mxn=Decimal("999.00"),
        final_price_mxn=Decimal("499.50"),
        avg_30d_price_mxn=Decimal("969.00"),
        lowest_90d_price_mxn=Decimal("849.00"),
    )
    assert verdict_low == PriceVerdict.HISTORICAL_LOW
    assert real_pct > Decimal("45.00")


def test_spanish_normalization():
    assert normalize_spanish_text("  Audífonos  Inalámbricos — Canción! ") == "audifonos inalambricos cancion"
