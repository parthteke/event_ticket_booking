from alembic import op
import sqlalchemy as sa


revision = "20261212_0002"
down_revision = "20261211_0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "events",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("event_code", sa.String(length=50), nullable=False),
        sa.Column("name", sa.String(length=255), nullable=False),
        sa.Column("venue", sa.String(length=255), nullable=False),
        sa.Column("category", sa.String(length=50), nullable=False),
        sa.Column("event_datetime", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ticket_price", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("available_seats", sa.Integer(), nullable=False),
        sa.CheckConstraint(
            "available_seats >= 0",
            name="ck_events_available_seats_nonnegative",
        ),
        sa.CheckConstraint(
            "ticket_price >= 0",
            name="ck_events_ticket_price_nonnegative",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("event_code", name="uq_events_event_code"),
        mysql_engine="InnoDB",
    )


def downgrade() -> None:
    op.drop_table("events")
