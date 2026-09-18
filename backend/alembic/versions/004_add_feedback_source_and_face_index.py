"""add_feedback_source_and_face_index

Revision ID: 004_feedback_source_face_index
Revises: 003_feedback_review
Create Date: 2026-09-18 03:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '004_feedback_source_face_index'
down_revision: Union[str, None] = '003_feedback_review'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add source and face_index columns to feedback table
    op.add_column(
        'feedback',
        sa.Column('source', sa.String(length=30), server_default='upload', nullable=False)
    )
    op.add_column(
        'feedback',
        sa.Column('face_index', sa.Integer(), nullable=True)
    )

    op.create_index(op.f('ix_feedback_source'), 'feedback', ['source'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_feedback_source'), table_name='feedback')
    op.drop_column('feedback', 'face_index')
    op.drop_column('feedback', 'source')
