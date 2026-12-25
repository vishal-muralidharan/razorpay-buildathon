"""feature_flags

Revision ID: 8c41d7e2a9b5
Revises: 17edd9d7cb01
Create Date: 2026-12-25 22:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8c41d7e2a9b5'
down_revision: Union[str, Sequence[str], None] = '17edd9d7cb01'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # The app makes missing tables when it starts, so the table can be there before this migration runs.
    op.create_table('feature_flags',
    sa.Column('key', sa.String(), nullable=False),
    sa.Column('enabled', sa.Boolean(), nullable=False),
    sa.Column('updated_by', sa.String(), nullable=True),
    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=True),
    sa.PrimaryKeyConstraint('key'),
    if_not_exists=True
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('feature_flags')
