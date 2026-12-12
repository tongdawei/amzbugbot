from __future__ import annotations

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import get_settings
from app.core.database import Base, get_db
from app.main import create_app
from app.models.entities import CouponStatus
from app.services.enrichment import enrich_coupon_pipeline


@pytest.fixture
async def client_and_session(tmp_path):
    db_file = tmp_path / "test_amzbugbot.db"
    engine = create_async_engine(f"sqlite+aiosqlite:///{db_file}", future=True)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    app = create_app()

    async def _override_get_db():
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = _override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield client, session_factory

    await engine.dispose()


async def test_full_b2b_to_c2c_lifecycle(client_and_session):
    client, session_factory = client_and_session
    admin_headers = {"X-Admin-Key": get_settings().admin_api_key}

    # 1. Health check
    health = await client.get("/health")
    assert health.status_code == 200
    assert health.json()["market"] == "MX"

    # 2. Seller submits a clearance coupon in Chinese portal
    submit_resp = await client.post(
        "/api/v1/seller/submissions",
        json={
            "company_or_store_name": "深圳声科跨境",
            "wechat_id": "sz_audio_01",
            "product_url": "https://www.amazon.com.mx/dp/B0TESTMX99",
            "promo_code": "CLEAR50MX",
            "discount_type": "percent",
            "discount_value": 50,
            "stackable_clip_coupon_pct": 10,
            "inventory_qty": 200,
            "category_slug": "tecnologia",
            "seller_note_zh": "FBA墨西哥本地仓清库存，支持6期免息",
        },
    )
    assert submit_resp.status_code == 201
    sub_data = submit_resp.json()
    lookup_token = sub_data["lookup_token"]
    coupon_id = sub_data["coupon_id"]
    short_code = sub_data["short_code"]

    # Run enrichment explicitly in test session (guarantees deterministic completion)
    async with session_factory() as session:
        enriched = await enrich_coupon_pipeline(session, coupon_id)
        assert enriched is not None
        assert enriched.status == CouponStatus.PENDING_REVIEW
        assert enriched.social_post_wa is not None
        assert "PRIMER COMENTARIO" in (enriched.social_post_fb or "")

    # 3. Seller checks status via lookup_token
    status_resp = await client.get(f"/api/v1/seller/submissions/{lookup_token}")
    assert status_resp.status_code == 200
    assert status_resp.json()["status"] == "pending_review"

    # 4. Admin lists pending review & approves + sponsors
    admin_list = await client.get("/api/v1/admin/submissions?status=pending_review", headers=admin_headers)
    assert admin_list.status_code == 200
    assert admin_list.json()["total"] == 1

    approve = await client.patch(
        f"/api/v1/admin/coupons/{coupon_id}",
        headers=admin_headers,
        json={"status": "active", "is_sponsored": True, "boost_weight": 20},
    )
    assert approve.status_code == 200
    slug = approve.json()["slug"]

    # 5. C-end deals feed, detail, search, and /go redirect
    deals = await client.get("/api/v1/deals")
    assert deals.status_code == 200
    assert deals.json()["total"] == 1

    detail = await client.get(f"/api/v1/deals/{slug}")
    assert detail.status_code == 200
    assert len(detail.json()["price_history"]) >= 1

    search_hit = await client.get("/api/v1/search?q=audifonos")
    assert search_hit.status_code == 200
    assert len(search_hit.json()["clearance_coupons"]) == 1

    # Non-3C search logs a search gap & still returns platform products
    search_miss = await client.get("/api/v1/search?q=tenis+para+correr")
    assert search_miss.status_code == 200
    assert len(search_miss.json()["clearance_coupons"]) == 0
    assert len(search_miss.json()["platform_products"]) >= 1

    gaps = await client.get("/api/v1/admin/insights/search-gaps", headers=admin_headers)
    assert gaps.status_code == 200
    assert any(g["normalized_query"] == "tenis para correr" for g in gaps.json()["items"])

    # /go redirect appends Amazon MX associate tag and increments click counter
    go_resp = await client.get(f"/go/{short_code}?ch=whatsapp", follow_redirects=False)
    assert go_resp.status_code == 302
    assert "tag=" in go_resp.headers["location"]

    # Check-URL tool works on Mercado Libre URL
    check_resp = await client.post(
        "/api/v1/tools/check-url",
        json={"url": "https://articulo.mercadolibre.com.mx/MLM-99887766"},
    )
    assert check_resp.status_code == 200
    assert check_resp.json()["platform"] == "mercadolibre_mx"
    assert len(check_resp.json()["cross_platform_matches"]) >= 1
