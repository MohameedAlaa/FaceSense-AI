"""store_feedback_crops_and_lock_tables

Revision ID: 005_feedback_image_data
Revises: 004_feedback_source_face_index
Create Date: 2026-12-30 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '005_feedback_image_data'
down_revision: Union[str, None] = '004_feedback_source_face_index'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLES = ('users', 'feedback', 'alembic_version')


def upgrade() -> None:
    # Hosted servers lose their disk on every deploy, so the crop lives with its record
    op.add_column('feedback', sa.Column('image_data', sa.LargeBinary(), nullable=True))

    # Supabase publishes every table in the public schema over its Data API. RLS without policies shuts
    # that door; this API connects as the table owner, which RLS does not restrict.
    if op.get_bind().dialect.name == 'postgresql':
        for table in TABLES:
            op.execute(f'ALTER TABLE {table} ENABLE ROW LEVEL SECURITY')


def downgrade() -> None:
    if op.get_bind().dialect.name == 'postgresql':
        for table in TABLES:
            op.execute(f'ALTER TABLE {table} DISABLE ROW LEVEL SECURITY')
    op.drop_column('feedback', 'image_data')
