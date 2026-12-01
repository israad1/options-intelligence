"""
Phase 2 models migration.

Creates:
  - score_weight_profile
  - csv_import_job
  - ai_pattern_summary

Alters:
  - recommendations: adds previous_confidence_score, score_delta,
    custom_confidence_score, custom_profile_id, custom_weights_snapshot
"""
from __future__ import annotations

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID


def upgrade(op) -> None:
    # ── score_weight_profile ─────────────────────────────────────────────────
    op.create_table(
        "score_weight_profile",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False, index=True),
        sa.Column("name", sa.String(50), nullable=False),
        sa.Column("is_default", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("weights", JSONB(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_score_weight_profile_user_id", "score_weight_profile", ["user_id"])

    # ── csv_import_job ───────────────────────────────────────────────────────
    op.create_table(
        "csv_import_job",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False, index=True),
        sa.Column("filename", sa.String(255), nullable=False),
        sa.Column("broker_format", sa.String(50), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default=sa.text("'pending'")),
        sa.Column("rows_total", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column("rows_imported", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column("rows_failed", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("import_summary", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("started_at", sa.DateTime(), nullable=True),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
    )
    op.create_index("ix_csv_import_job_user_id", "csv_import_job", ["user_id"])

    # ── ai_pattern_summary ───────────────────────────────────────────────────
    op.create_table(
        "ai_pattern_summary",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("user_id", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False, unique=True, index=True),
        sa.Column("entries_analyzed", sa.Integer(), nullable=False, server_default=sa.text("0")),
        sa.Column("pattern_text", sa.Text(), nullable=True),
        sa.Column("patterns_json", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("generated_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
        sa.Column("status", sa.String(20), nullable=False, server_default=sa.text("'idle'")),
    )
    op.create_index("ix_ai_pattern_summary_user_id", "ai_pattern_summary", ["user_id"])

    # ── recommendations: new columns ─────────────────────────────────────────
    op.add_column("recommendations", sa.Column("previous_confidence_score", sa.Float(), nullable=True))
    op.add_column("recommendations", sa.Column("score_delta", sa.Float(), nullable=True))
    op.add_column("recommendations", sa.Column("custom_confidence_score", sa.Float(), nullable=True))
    op.add_column(
        "recommendations",
        sa.Column(
            "custom_profile_id",
            UUID(as_uuid=True),
            sa.ForeignKey("score_weight_profile.id"),
            nullable=True,
        ),
    )
    op.add_column("recommendations", sa.Column("custom_weights_snapshot", JSONB(), nullable=True))


def downgrade(op) -> None:
    # Remove recommendation columns
    op.drop_column("recommendations", "custom_weights_snapshot")
    op.drop_column("recommendations", "custom_profile_id")
    op.drop_column("recommendations", "custom_confidence_score")
    op.drop_column("recommendations", "score_delta")
    op.drop_column("recommendations", "previous_confidence_score")

    # Drop tables
    op.drop_index("ix_ai_pattern_summary_user_id", "ai_pattern_summary")
    op.drop_table("ai_pattern_summary")

    op.drop_index("ix_csv_import_job_user_id", "csv_import_job")
    op.drop_table("csv_import_job")

    op.drop_index("ix_score_weight_profile_user_id", "score_weight_profile")
    op.drop_table("score_weight_profile")
