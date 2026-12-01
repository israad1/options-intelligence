"""
Score weight profile CRUD.
Users can create named weight profiles for custom re-scoring.
Max 5 profiles per user.
"""
from __future__ import annotations

import uuid
from datetime import datetime

from fastapi import APIRouter, HTTPException, status
from pydantic import BaseModel, validator
from sqlmodel import select

from app.core.deps import CurrentUser, DBSession
from app.models.score_profile import ScoreWeightProfile
from app.models.recommendation import Recommendation

# NOTE: app.services.rescore_service must be created by the services agent.
# Expected interface:
#   validate_weights(weights: dict) -> tuple[bool, str | None]
#   rescore_recommendation(rec: Recommendation, weights: dict) -> float
#   DEFAULT_WEIGHTS: dict[str, float]
from app.services.rescore_service import validate_weights, rescore_recommendation, DEFAULT_WEIGHTS

router = APIRouter(prefix="/score-profiles", tags=["score-profiles"])

MAX_PROFILES_PER_USER = 5


class WeightsSchema(BaseModel):
    iv_score: float = 0.25
    hv_iv_score: float = 0.15
    technical_score: float = 0.20
    liquidity_score: float = 0.15
    event_risk_score: float = 0.15
    portfolio_conflict_score: float = 0.10

    @validator("*", pre=True)
    def positive(cls, v):
        if v < 0:
            raise ValueError("Weights must be non-negative")
        return v


class ScoreProfileCreate(BaseModel):
    name: str
    weights: WeightsSchema
    is_default: bool = False


class ScoreProfileUpdate(BaseModel):
    name: str | None = None
    weights: WeightsSchema | None = None
    is_default: bool | None = None


class ScoreProfileResponse(BaseModel):
    id: str
    name: str
    weights: dict
    is_default: bool
    created_at: str
    updated_at: str


class RescoreRequest(BaseModel):
    recommendation_id: str
    profile_id: str | None = None   # use saved profile
    weights: WeightsSchema | None = None  # or inline weights


class RescoreResponse(BaseModel):
    recommendation_id: str
    symbol: str
    original_confidence: float
    custom_confidence: float
    confidence_delta: float
    weights_used: dict
    profile_name: str | None


@router.get("", response_model=list[ScoreProfileResponse])
def list_profiles(
    current_user: CurrentUser,
    db: DBSession,
):
    profiles = db.exec(
        select(ScoreWeightProfile)
        .where(ScoreWeightProfile.user_id == current_user.id)
        .order_by(ScoreWeightProfile.created_at)
    ).all()
    return [_to_response(p) for p in profiles]


@router.post("", response_model=ScoreProfileResponse, status_code=status.HTTP_201_CREATED)
def create_profile(
    payload: ScoreProfileCreate,
    current_user: CurrentUser,
    db: DBSession,
):
    existing = db.exec(
        select(ScoreWeightProfile).where(ScoreWeightProfile.user_id == current_user.id)
    ).all()
    if len(existing) >= MAX_PROFILES_PER_USER:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST,
            f"Maximum {MAX_PROFILES_PER_USER} profiles per user",
        )

    weights_dict = payload.weights.dict()
    is_valid, err = validate_weights(weights_dict)
    if not is_valid:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, err)

    # If this is default, unset others
    if payload.is_default:
        for p in existing:
            p.is_default = False
        db.flush()

    profile = ScoreWeightProfile(
        user_id=current_user.id,
        name=payload.name,
        weights=weights_dict,
        is_default=payload.is_default,
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return _to_response(profile)


@router.patch("/{profile_id}", response_model=ScoreProfileResponse)
def update_profile(
    profile_id: uuid.UUID,
    payload: ScoreProfileUpdate,
    current_user: CurrentUser,
    db: DBSession,
):
    profile = db.exec(
        select(ScoreWeightProfile)
        .where(ScoreWeightProfile.id == profile_id)
        .where(ScoreWeightProfile.user_id == current_user.id)
    ).first()
    if not profile:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profile not found")

    if payload.name is not None:
        profile.name = payload.name
    if payload.weights is not None:
        weights_dict = payload.weights.dict()
        is_valid, err = validate_weights(weights_dict)
        if not is_valid:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, err)
        profile.weights = weights_dict
    if payload.is_default is not None and payload.is_default:
        # Unset all others
        all_profiles = db.exec(
            select(ScoreWeightProfile).where(ScoreWeightProfile.user_id == current_user.id)
        ).all()
        for p in all_profiles:
            p.is_default = False
        profile.is_default = True

    profile.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(profile)
    return _to_response(profile)


@router.delete("/{profile_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_profile(
    profile_id: uuid.UUID,
    current_user: CurrentUser,
    db: DBSession,
):
    profile = db.exec(
        select(ScoreWeightProfile)
        .where(ScoreWeightProfile.id == profile_id)
        .where(ScoreWeightProfile.user_id == current_user.id)
    ).first()
    if not profile:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Profile not found")
    db.delete(profile)
    db.commit()


@router.post("/rescore", response_model=RescoreResponse)
def rescore(
    payload: RescoreRequest,
    current_user: CurrentUser,
    db: DBSession,
):
    rec = db.exec(
        select(Recommendation)
        .where(Recommendation.id == uuid.UUID(payload.recommendation_id))
        .where(Recommendation.user_id == current_user.id)
    ).first()
    if not rec:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Recommendation not found")

    profile_name = None
    if payload.profile_id:
        profile = db.exec(
            select(ScoreWeightProfile)
            .where(ScoreWeightProfile.id == uuid.UUID(payload.profile_id))
            .where(ScoreWeightProfile.user_id == current_user.id)
        ).first()
        if not profile:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Profile not found")
        weights_dict = profile.weights
        profile_name = profile.name
    elif payload.weights:
        weights_dict = payload.weights.dict()
        is_valid, err = validate_weights(weights_dict)
        if not is_valid:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, err)
    else:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Provide either profile_id or weights")

    custom_score = rescore_recommendation(rec, weights_dict)

    # Store non-destructively
    rec.custom_confidence_score = custom_score
    rec.custom_profile_id = uuid.UUID(payload.profile_id) if payload.profile_id else None
    rec.custom_weights_snapshot = weights_dict
    db.commit()

    return RescoreResponse(
        recommendation_id=str(rec.id),
        symbol=rec.symbol,
        original_confidence=rec.confidence_score,
        custom_confidence=custom_score,
        confidence_delta=round(custom_score - rec.confidence_score, 2),
        weights_used=weights_dict,
        profile_name=profile_name,
    )


def _to_response(p: ScoreWeightProfile) -> ScoreProfileResponse:
    return ScoreProfileResponse(
        id=str(p.id),
        name=p.name,
        weights=p.weights,
        is_default=p.is_default,
        created_at=p.created_at.isoformat(),
        updated_at=p.updated_at.isoformat(),
    )
