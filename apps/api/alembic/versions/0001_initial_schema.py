"""Initial schema for AmzBugBot MX

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-12
"""
from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    is_pg = bind.dialect.name == "postgresql"
    if is_pg:
        op.execute("CREATE EXTENSION IF NOT EXISTS unaccent;")
        op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm;")

    op.create_table(
        "products",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("country_code", sa.String(2), nullable=False, server_default="MX"),
        sa.Column("currency", sa.String(3), nullable=False, server_default="MXN"),
        sa.Column("platform", sa.String(32), nullable=False),
        sa.Column("external_id", sa.String(64), nullable=False),
        sa.Column("gtin_ean", sa.String(32), nullable=True),
        sa.Column("title_raw", sa.Text(), nullable=False),
        sa.Column("title_es", sa.Text(), nullable=False),
        sa.Column("title_norm", sa.Text(), nullable=False, server_default=""),
        sa.Column("brand", sa.String(120), nullable=True),
        sa.Column("category_slug", sa.String(64), nullable=False, server_default="tecnologia"),
        sa.Column("image_url", sa.Text(), nullable=True),
        sa.Column("raw_url", sa.Text(), nullable=False),
        sa.Column("current_price_mxn", sa.Numeric(12, 2), nullable=False),
        sa.Column("list_price_mxn", sa.Numeric(12, 2), nullable=True),
        sa.Column("avg_30d_price_mxn", sa.Numeric(12, 2), nullable=True),
        sa.Column("lowest_90d_price_mxn", sa.Numeric(12, 2), nullable=True),
        sa.Column("rating", sa.Numeric(3, 2), nullable=True),
        sa.Column("review_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("is_local_warehouse", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("msi_months", sa.SmallInteger(), nullable=False, server_default="0"),
        sa.Column("price_updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("platform", "external_id", name="uq_products_platform_external_id"),
    )
    op.create_index("ix_products_category_slug", "products", ["category_slug"])
    op.create_index("ix_products_gtin_ean", "products", ["gtin_ean"])
    if is_pg:
        op.execute(
            "CREATE INDEX ix_products_title_es_trgm ON products USING gin (title_es gin_trgm_ops);"
        )

    op.create_table(
        "price_snapshots",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("product_id", sa.String(36), sa.ForeignKey("products.id", ondelete="CASCADE"), nullable=False),
        sa.Column("price_mxn", sa.Numeric(12, 2), nullable=False),
        sa.Column("source", sa.String(32), nullable=False, server_default="keepa"),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_price_snapshots_product_recorded", "price_snapshots", ["product_id", "recorded_at"])

    op.create_table(
        "sellers",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("company_or_store_name", sa.String(160), nullable=False),
        sa.Column("wechat_id", sa.String(80), nullable=False),
        sa.Column("email", sa.String(160), nullable=True),
        sa.Column("platform_focus", sa.String(32), nullable=False, server_default="amazon_mx"),
        sa.Column("trust_tier", sa.String(16), nullable=False, server_default="new"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_sellers_wechat_id", "sellers", ["wechat_id"])

    op.create_table(
        "coupons",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("country_code", sa.String(2), nullable=False, server_default="MX"),
        sa.Column("slug", sa.String(180), nullable=False, unique=True),
        sa.Column("short_code", sa.String(16), nullable=False, unique=True),
        sa.Column("lookup_token", sa.String(24), nullable=True, unique=True),
        sa.Column("source_type", sa.String(32), nullable=False),
        sa.Column("platform", sa.String(32), nullable=False),
        sa.Column("product_id", sa.String(36), sa.ForeignKey("products.id", ondelete="SET NULL"), nullable=True),
        sa.Column("seller_id", sa.String(36), sa.ForeignKey("sellers.id", ondelete="SET NULL"), nullable=True),
        sa.Column("promo_code", sa.String(64), nullable=True),
        sa.Column("promo_url", sa.Text(), nullable=True),
        sa.Column("stackable_clip_coupon_pct", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("min_spend_mxn", sa.Numeric(12, 2), nullable=True),
        sa.Column("bank_name", sa.String(64), nullable=True),
        sa.Column("inventory_qty", sa.Integer(), nullable=True),
        sa.Column("discount_type", sa.String(16), nullable=False, server_default="percent"),
        sa.Column("discount_value", sa.Numeric(10, 2), nullable=False),
        sa.Column("final_price_mxn", sa.Numeric(12, 2), nullable=True),
        sa.Column("real_discount_pct", sa.Numeric(5, 2), nullable=False, server_default="0.00"),
        sa.Column("price_verdict", sa.String(32), nullable=False, server_default="normal"),
        sa.Column("ai_title_es", sa.Text(), nullable=False),
        sa.Column("ai_bullets_es", sa.JSON(), nullable=False),
        sa.Column("social_post_wa", sa.Text(), nullable=True),
        sa.Column("social_post_fb", sa.Text(), nullable=True),
        sa.Column("seller_note_zh", sa.Text(), nullable=True),
        sa.Column("review_notes", sa.Text(), nullable=True),
        sa.Column("status", sa.String(24), nullable=False, server_default="pending_verify"),
        sa.Column("is_sponsored", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("boost_weight", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("valid_clicks", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("copy_code_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("reported_valid_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("reported_invalid_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("last_verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_coupons_status_source", "coupons", ["status", "source_type"])
    op.create_index("ix_coupons_expires_at", "coupons", ["expires_at"])

    op.create_table(
        "outbound_clicks",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("coupon_id", sa.String(36), sa.ForeignKey("coupons.id", ondelete="SET NULL"), nullable=True),
        sa.Column("product_id", sa.String(36), sa.ForeignKey("products.id", ondelete="SET NULL"), nullable=True),
        sa.Column("event_type", sa.String(32), nullable=False),
        sa.Column("referrer_channel", sa.String(32), nullable=False, server_default="web"),
        sa.Column("ip_hash", sa.String(64), nullable=False),
        sa.Column("user_agent_hash", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_outbound_clicks_coupon_created", "outbound_clicks", ["coupon_id", "created_at"])

    op.create_table(
        "search_gaps",
        sa.Column("normalized_query", sa.String(160), primary_key=True),
        sa.Column("search_count", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("zero_clearance_count", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("last_searched_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("search_gaps")
    op.drop_table("outbound_clicks")
    op.drop_table("coupons")
    op.drop_table("sellers")
    op.drop_table("price_snapshots")
    op.drop_table("products")
