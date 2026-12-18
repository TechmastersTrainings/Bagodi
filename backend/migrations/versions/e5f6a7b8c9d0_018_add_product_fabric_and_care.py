"""018_add_product_fabric_and_care

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-12-18 15:15:00.000000
"""

import sqlalchemy as sa
from alembic import op

revision = "e5f6a7b8c9d0"
down_revision = "d4e5f6a7b8c9"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("products", sa.Column("fabric_details", sa.Text(), nullable=True))
    op.add_column("products", sa.Column("care_instructions", sa.Text(), nullable=True))


def downgrade():
    op.drop_column("products", "care_instructions")
    op.drop_column("products", "fabric_details")
