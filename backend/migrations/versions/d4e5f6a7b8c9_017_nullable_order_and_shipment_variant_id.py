"""017_nullable_order_and_shipment_variant_id

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-12-18 15:00:00.000000
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "d4e5f6a7b8c9"
down_revision = "c3d4e5f6a7b8"
branch_labels = None
depends_on = None


def _replace_variant_fk(table_name: str, nullable: bool, ondelete: str) -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    for fk in inspector.get_foreign_keys(table_name):
        if fk.get("constrained_columns") == ["variant_id"] and fk.get("name"):
            op.drop_constraint(fk["name"], table_name, type_="foreignkey")

    op.alter_column(
        table_name,
        "variant_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=nullable,
    )
    op.create_foreign_key(
        f"{table_name}_variant_id_fkey",
        table_name,
        "product_variants",
        ["variant_id"],
        ["id"],
        ondelete=ondelete,
    )


def upgrade():
    _replace_variant_fk("order_items", nullable=True, ondelete="SET NULL")
    _replace_variant_fk("shipment_items", nullable=True, ondelete="SET NULL")


def downgrade():
    _replace_variant_fk("shipment_items", nullable=False, ondelete="RESTRICT")
    _replace_variant_fk("order_items", nullable=False, ondelete="RESTRICT")
