from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql


revision = "20261212_0003"
down_revision = "20261212_0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column(
        "events",
        "event_datetime",
        existing_type=sa.DateTime(timezone=True),
        type_=sa.DateTime(timezone=True).with_variant(
            mysql.DATETIME(fsp=6),
            "mysql",
        ),
        existing_nullable=False,
    )


def downgrade() -> None:
    op.alter_column(
        "events",
        "event_datetime",
        existing_type=sa.DateTime(timezone=True).with_variant(
            mysql.DATETIME(fsp=6),
            "mysql",
        ),
        type_=sa.DateTime(timezone=True),
        existing_nullable=False,
    )
