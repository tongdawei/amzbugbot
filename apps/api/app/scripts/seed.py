from __future__ import annotations

import asyncio
from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select

from app.core.database import AsyncSessionLocal, Base, engine
from app.models.entities import (
    Coupon,
    CouponSourceType,
    CouponStatus,
    DiscountType,
    Platform,
    PriceSnapshot,
    PriceVerdict,
    Product,
    Seller,
    SellerTrustTier,
)


async def seed_demo_data() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    now = datetime.now(timezone.utc)
    async with AsyncSessionLocal() as session:
        existing = (await session.execute(select(Coupon.id).limit(1))).first()
        if existing:
            print("Database already contains coupons; skipping seed.")
            return

        seller_sz = Seller(
            company_or_store_name="Shenzhen SoundTech MX",
            wechat_id="sz_soundtech_mx",
            email="ops@soundtech.example.com",
            platform_focus="amazon_mx",
            trust_tier=SellerTrustTier.VERIFIED,
        )
        seller_home = Seller(
            company_or_store_name="SmartHogar Directo",
            wechat_id="smarthogar_ml",
            email="sales@smarthogar.example.com",
            platform_focus="mercadolibre_mx",
            trust_tier=SellerTrustTier.VIP,
        )
        session.add_all([seller_sz, seller_home])
        await session.flush()

        products_spec = [
            Product(
                platform=Platform.AMAZON_MX,
                external_id="B0D3MXANC1",
                gtin_ean="7501234567890",
                title_raw="Audífonos Bluetooth ANC Pro 45h Carga Rápida USB-C",
                title_es="Audífonos Bluetooth ANC Pro 45h con Cancelación Activa de Ruido USB-C",
                brand="SoundTech",
                category_slug="tecnologia",
                image_url="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600",
                raw_url="https://www.amazon.com.mx/dp/B0D3MXANC1",
                current_price_mxn=Decimal("999.00"),
                list_price_mxn=Decimal("1299.00"),
                avg_30d_price_mxn=Decimal("969.00"),
                lowest_90d_price_mxn=Decimal("849.00"),
                rating=Decimal("4.7"),
                review_count=620,
                is_local_warehouse=True,
                msi_months=6,
            ),
            Product(
                platform=Platform.MERCADOLIBRE_MX,
                external_id="MLM2188901234",
                gtin_ean="7501234567891",
                title_raw="Cargador GaN 65W 3 Puertos USB-C PD Carga Rápida Laptop y Celular",
                title_es="Cargador GaN 65W 3 Puertos USB-C PD Carga Rápida para MacBook, iPhone y Android",
                brand="VoltMax",
                category_slug="tecnologia",
                image_url="https://images.unsplash.com/photo-1583863788434-e58a36330cf0?w=600",
                raw_url="https://articulo.mercadolibre.com.mx/MLM-2188901234",
                current_price_mxn=Decimal("599.00"),
                list_price_mxn=Decimal("799.00"),
                avg_30d_price_mxn=Decimal("579.00"),
                lowest_90d_price_mxn=Decimal("499.00"),
                rating=Decimal("4.8"),
                review_count=435,
                is_local_warehouse=True,
                msi_months=3,
            ),
            Product(
                platform=Platform.AMAZON_MX,
                external_id="B0D9CAM2K1",
                gtin_ean="7501234567892",
                title_raw="Cámara de Seguridad WiFi Interior 2K 360° Visión Nocturna Alexa",
                title_es="Cámara de Seguridad WiFi 2K 360° con Visión Nocturna a Color y Alexa",
                brand="CasaSegura",
                category_slug="hogar-inteligente",
                image_url="https://images.unsplash.com/photo-1558002038-1055907df827?w=600",
                raw_url="https://www.amazon.com.mx/dp/B0D9CAM2K1",
                current_price_mxn=Decimal("749.00"),
                list_price_mxn=Decimal("949.00"),
                avg_30d_price_mxn=Decimal("729.00"),
                lowest_90d_price_mxn=Decimal("649.00"),
                rating=Decimal("4.6"),
                review_count=890,
                is_local_warehouse=True,
                msi_months=6,
            ),
            Product(
                platform=Platform.MERCADOLIBRE_MX,
                external_id="MLM2199804567",
                gtin_ean="7501234567893",
                title_raw="Freidora de Aire Digital 5.5L Acero Inoxidable 8 Modos",
                title_es="Freidora de Aire Digital 5.5L Acero Inoxidable Sin Aceite 8 Programas",
                brand="ChefFácil",
                category_slug="hogar-inteligente",
                image_url="https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=600",
                raw_url="https://articulo.mercadolibre.com.mx/MLM-2199804567",
                current_price_mxn=Decimal("1499.00"),
                list_price_mxn=Decimal("1899.00"),
                avg_30d_price_mxn=Decimal("1449.00"),
                lowest_90d_price_mxn=Decimal("1299.00"),
                rating=Decimal("4.7"),
                review_count=512,
                is_local_warehouse=True,
                msi_months=12,
            ),
        ]
        from app.services.pricing import normalize_spanish_text

        for prod in products_spec:
            prod.title_norm = normalize_spanish_text(
                f"{prod.title_es} {prod.brand or ''} {prod.category_slug}"
            )
        session.add_all(products_spec)
        await session.flush()

        for prod in products_spec:
            for days_ago, factor in [(60, Decimal("1.08")), (30, Decimal("1.02")), (14, Decimal("0.96")), (1, Decimal("1.00"))]:
                session.add(
                    PriceSnapshot(
                        product_id=prod.id,
                        price_mxn=(prod.current_price_mxn * factor).quantize(Decimal("0.01")),
                        source="keepa" if prod.platform == Platform.AMAZON_MX else "ml_api",
                        recorded_at=now - timedelta(days=days_ago),
                    )
                )

        coupons = [
            Coupon(
                slug="audifonos-bluetooth-anc-pro-50-off-amz",
                short_code="anc50mx1",
                lookup_token="MX-DEMO0001",
                source_type=CouponSourceType.SELLER_CLEARANCE,
                platform=Platform.AMAZON_MX,
                product_id=products_spec[0].id,
                seller_id=seller_sz.id,
                promo_code="ANC50MX",
                discount_type=DiscountType.PERCENT,
                discount_value=Decimal("50.00"),
                final_price_mxn=Decimal("499.50"),
                real_discount_pct=Decimal("48.45"),
                price_verdict=PriceVerdict.HISTORICAL_LOW,
                ai_title_es="Audífonos Bluetooth ANC Pro 45h — 50% OFF con cupón exclusivo",
                ai_bullets_es=[
                    "Precio mínimo histórico verificado: $499.50 MXN (antes $999 MXN).",
                    "Envío Prime gratis desde almacén en México.",
                    "Hasta 6 meses sin intereses con tarjetas participantes.",
                ],
                social_post_wa="🔥 *50% OFF EN AMAZON MÉXICO*\n🎧 Audífonos ANC Pro 45h\n💰 De ~$999~ a *$499 MXN*\n🎟️ Código: ANC50MX",
                social_post_fb="🚨 Bajón histórico en Audífonos ANC Pro (50% OFF): quedan en $499 MXN.\n👇 Enlace y código en el primer comentario.",
                status=CouponStatus.ACTIVE,
                is_sponsored=True,
                boost_weight=25,
                valid_clicks=142,
                copy_code_count=89,
                reported_valid_count=18,
                expires_at=now + timedelta(days=10),
                last_verified_at=now,
            ),
            Coupon(
                slug="cargador-gan-65w-3-puertos-45-off-ml",
                short_code="gan65ml2",
                lookup_token="MX-DEMO0002",
                source_type=CouponSourceType.SELLER_CLEARANCE,
                platform=Platform.MERCADOLIBRE_MX,
                product_id=products_spec[1].id,
                seller_id=seller_home.id,
                promo_code="VOLT45MX",
                discount_type=DiscountType.PERCENT,
                discount_value=Decimal("45.00"),
                final_price_mxn=Decimal("329.45"),
                real_discount_pct=Decimal("43.10"),
                price_verdict=PriceVerdict.HISTORICAL_LOW,
                ai_title_es="Cargador GaN 65W 3 Puertos USB-C — 45% OFF Envío Full",
                ai_bullets_es=[
                    "Carga laptop y celular al mismo tiempo por solo $329.45 MXN.",
                    "Envío Full en 24h desde bodega Mercado Libre México.",
                    "Compatible con PD 3.0 y PPS (MacBook, iPhone, Samsung).",
                ],
                status=CouponStatus.ACTIVE,
                is_sponsored=False,
                boost_weight=10,
                valid_clicks=98,
                copy_code_count=61,
                reported_valid_count=12,
                expires_at=now + timedelta(days=7),
                last_verified_at=now,
            ),
            Coupon(
                slug="camara-seguridad-wifi-2k-alexa-40-off",
                short_code="cam2k403",
                lookup_token="MX-DEMO0003",
                source_type=CouponSourceType.SELLER_CLEARANCE,
                platform=Platform.AMAZON_MX,
                product_id=products_spec[2].id,
                seller_id=seller_sz.id,
                promo_code="CAM2K40",
                stackable_clip_coupon_pct=10,
                discount_type=DiscountType.PERCENT,
                discount_value=Decimal("40.00"),
                final_price_mxn=Decimal("404.46"),
                real_discount_pct=Decimal("44.52"),
                price_verdict=PriceVerdict.HISTORICAL_LOW,
                ai_title_es="Cámara WiFi 2K 360° Alexa — Cupón 10% + Código 40% OFF",
                ai_bullets_es=[
                    "Doble descuento acumulado: queda en $404.46 MXN.",
                    "Visión nocturna a color y detección de movimiento por app.",
                    "Envío Prime local con devolución gratis.",
                ],
                status=CouponStatus.ACTIVE,
                boost_weight=15,
                valid_clicks=76,
                copy_code_count=49,
                reported_valid_count=9,
                expires_at=now + timedelta(days=5),
                last_verified_at=now,
            ),
            Coupon(
                slug="freidora-aire-digital-5-5l-40-off-ml",
                short_code="airfry44",
                lookup_token="MX-DEMO0004",
                source_type=CouponSourceType.SELLER_CLEARANCE,
                platform=Platform.MERCADOLIBRE_MX,
                product_id=products_spec[3].id,
                seller_id=seller_home.id,
                promo_code="CHEF40MX",
                discount_type=DiscountType.PERCENT,
                discount_value=Decimal("40.00"),
                final_price_mxn=Decimal("899.40"),
                real_discount_pct=Decimal("37.93"),
                price_verdict=PriceVerdict.HISTORICAL_LOW,
                ai_title_es="Freidora de Aire Digital 5.5L Acero Inoxidable — 40% OFF",
                ai_bullets_es=[
                    "Precio liquidación: $899.40 MXN (antes $1,499 MXN).",
                    "Envío Full gratis + hasta 12 MSI.",
                    "8 programas preestablecidos y canasta antiadherente.",
                ],
                status=CouponStatus.ACTIVE,
                boost_weight=12,
                valid_clicks=115,
                copy_code_count=73,
                reported_valid_count=14,
                expires_at=now + timedelta(days=8),
                last_verified_at=now,
            ),
            # Public / Bank fallback promos for non-3C searches
            Coupon(
                slug="cupon-bancario-bbva-amazon-mx-10-off",
                short_code="bbva10am",
                source_type=CouponSourceType.BANK_PROMO,
                platform=Platform.AMAZON_MX,
                promo_code="BBVA10MX",
                bank_name="BBVA",
                min_spend_mxn=Decimal("2000.00"),
                discount_type=DiscountType.PERCENT,
                discount_value=Decimal("10.00"),
                real_discount_pct=Decimal("10.00"),
                price_verdict=PriceVerdict.GOOD_DEAL,
                ai_title_es="10% OFF adicional con tarjeta BBVA en compras desde $2,000 MXN (Amazon MX)",
                ai_bullets_es=["Aplica en casi toda la tienda con tarjeta digital BBVA."],
                status=CouponStatus.ACTIVE,
                boost_weight=20,
                expires_at=now + timedelta(days=30),
                last_verified_at=now,
            ),
            Coupon(
                slug="cupon-mercadopago-mercadolibre-150-off",
                short_code="mp150mlm",
                source_type=CouponSourceType.PLATFORM_PUBLIC,
                platform=Platform.MERCADOLIBRE_MX,
                promo_code="MPAGO150",
                bank_name="Mercado Pago",
                min_spend_mxn=Decimal("1200.00"),
                discount_type=DiscountType.FIXED_MXN,
                discount_value=Decimal("150.00"),
                real_discount_pct=Decimal("12.50"),
                price_verdict=PriceVerdict.GOOD_DEAL,
                ai_title_es="$150 MXN de descuento pagando con Mercado Pago en compras desde $1,200 MXN",
                ai_bullets_es=["Válido en envíos Full y vendedores participantes de Mercado Libre."],
                status=CouponStatus.ACTIVE,
                boost_weight=18,
                expires_at=now + timedelta(days=30),
                last_verified_at=now,
            ),
        ]
        session.add_all(coupons)
        await session.commit()
        print(f"Seeded {len(products_spec)} products and {len(coupons)} coupons for MX.")


if __name__ == "__main__":
    asyncio.run(seed_demo_data())
