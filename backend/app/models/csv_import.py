import uuid
from datetime import datetime
from typing import Any
from sqlmodel import SQLModel, Field, Column
from sqlalchemy import JSON


class CSVImportJob(SQLModel, table=True):
    __tablename__ = "csv_import_job"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", index=True)
    filename: str = Field(max_length=255)
    broker_format: str | None = Field(default=None, max_length=50)  # "tastytrade", "td_ameritrade", "ibkr", "schwab", "unknown"
    status: str = Field(default="pending")  # pending, processing, completed, failed
    rows_total: int = Field(default=0)
    rows_imported: int = Field(default=0)
    rows_failed: int = Field(default=0)
    error_message: str | None = Field(default=None)
    import_summary: dict = Field(default_factory=dict, sa_column=Column(JSON, server_default="{}"))
    started_at: datetime | None = Field(default=None)
    completed_at: datetime | None = Field(default=None)
    created_at: datetime = Field(default_factory=datetime.utcnow)
