"""
Broker CSV import endpoint.
Accepts CSV file upload, launches background Celery task,
returns job_id for polling status.

NOTE: The following services must be created by the services agent:
  - app.workers.tasks.run_csv_import  (Celery task)
  - app.services.csv_parser_service.parse_csv_content(csv_content) -> (broker, records, errors)
"""
from __future__ import annotations

import uuid
from datetime import datetime

from fastapi import APIRouter, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlmodel import select

from app.core.deps import CurrentUser, DBSession
from app.models.csv_import import CSVImportJob

router = APIRouter(prefix="/journal/import", tags=["journal"])

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB


class ImportJobResponse(BaseModel):
    job_id: str
    status: str
    broker_format: str | None
    rows_total: int
    rows_imported: int
    rows_failed: int
    error_message: str | None
    import_summary: dict
    created_at: str
    completed_at: str | None


@router.post("", response_model=ImportJobResponse, status_code=status.HTTP_202_ACCEPTED)
async def import_csv(
    file: UploadFile,
    current_user: CurrentUser,
    db: DBSession,
):
    """
    Upload a broker CSV file. Launches background import job.
    Returns job_id to poll for status.
    Supported brokers: TastyTrade, TD Ameritrade, Schwab, IBKR.
    """
    if not file.filename or not file.filename.endswith(".csv"):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Only .csv files are supported")

    content_bytes = await file.read()
    if len(content_bytes) > MAX_FILE_SIZE:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "File too large (max 5MB)")

    try:
        csv_content = content_bytes.decode("utf-8")
    except UnicodeDecodeError:
        try:
            csv_content = content_bytes.decode("latin-1")
        except Exception:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "Could not decode file. Ensure it is a valid CSV.",
            )

    # Create job record
    job = CSVImportJob(
        user_id=current_user.id,
        filename=file.filename[:255],
        status="pending",
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    # Launch background task
    try:
        from app.workers.tasks import run_csv_import

        run_csv_import.delay(str(job.id), str(current_user.id), csv_content)
    except Exception:
        # If Celery is not available, run synchronously
        from app.services.csv_parser_service import parse_csv_content
        from app.models.journal import JournalEntry

        broker, records, errors = parse_csv_content(csv_content)
        job.broker_format = broker
        job.rows_total = len(records)
        job.status = "processing"
        imported = 0
        for record in records:
            try:
                entry = JournalEntry(
                    user_id=current_user.id,
                    **{
                        k: v
                        for k, v in record.items()
                        if hasattr(JournalEntry, k) and k != "id"
                    },
                )
                db.add(entry)
                imported += 1
            except Exception as exc:
                errors.append(str(exc))
        db.commit()
        job.rows_imported = imported
        job.rows_failed = len(errors)
        job.status = "completed"
        job.completed_at = datetime.utcnow()
        job.import_summary = {"errors": errors[:10], "broker": broker}
        db.commit()

    db.refresh(job)
    return _to_response(job)


@router.get("/{job_id}", response_model=ImportJobResponse)
def get_import_status(
    job_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
):
    job = db.exec(
        select(CSVImportJob)
        .where(CSVImportJob.id == job_id)
        .where(CSVImportJob.user_id == current_user.id)
    ).first()
    if not job:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Import job not found")
    return _to_response(job)


@router.get("", response_model=list[ImportJobResponse])
def list_import_jobs(
    current_user: CurrentUser,
    db: DBSession,
):
    jobs = db.exec(
        select(CSVImportJob)
        .where(CSVImportJob.user_id == current_user.id)
        .order_by(CSVImportJob.created_at.desc())
        .limit(20)
    ).all()
    return [_to_response(j) for j in jobs]


def _to_response(job: CSVImportJob) -> ImportJobResponse:
    return ImportJobResponse(
        job_id=str(job.id),
        status=job.status,
        broker_format=job.broker_format,
        rows_total=job.rows_total,
        rows_imported=job.rows_imported,
        rows_failed=job.rows_failed,
        error_message=job.error_message,
        import_summary=job.import_summary or {},
        created_at=job.created_at.isoformat(),
        completed_at=job.completed_at.isoformat() if job.completed_at else None,
    )
