"""Apartment position and size, general call-back leads, internal lead notes."""

import sqlalchemy as sa
from alembic import op

revision = "24_crm_panel"
down_revision = "20_refresh"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("apartments", sa.Column("block", sa.Integer(), nullable=True))
    op.add_column("apartments", sa.Column("floor", sa.Integer(), nullable=True))
    op.add_column("apartments", sa.Column("area_m2", sa.Float(), nullable=True))
    op.alter_column("leads", "apartment_id", existing_type=sa.Integer(), nullable=True)
    op.create_table(
        "lead_notes",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("company_id", sa.Integer(), sa.ForeignKey("companies.id"), nullable=False),
        sa.Column("lead_id", sa.Integer(), nullable=False),
        sa.Column("author_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("body", sa.String(length=1000), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["company_id", "lead_id"], ["leads.company_id", "leads.id"]),
    )
    op.create_index("ix_lead_notes_company_id", "lead_notes", ["company_id"])
    op.create_index("ix_lead_notes_lead_id", "lead_notes", ["lead_id"])


def downgrade():
    op.drop_index("ix_lead_notes_lead_id", table_name="lead_notes")
    op.drop_index("ix_lead_notes_company_id", table_name="lead_notes")
    op.drop_table("lead_notes")
    # Fails, and keeps the data, if general call-back leads exist.
    op.alter_column("leads", "apartment_id", existing_type=sa.Integer(), nullable=False)
    op.drop_column("apartments", "area_m2")
    op.drop_column("apartments", "floor")
    op.drop_column("apartments", "block")
