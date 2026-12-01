from fastapi import APIRouter, Depends, HTTPException
from app.schemas.execution import ExecutionRequest, ExecutionResponse
from app.services.broker import broker_service
from app.core.deps import get_current_user

router = APIRouter()

@router.post("/", response_model=ExecutionResponse)
async def submit_order(req: ExecutionRequest, current_user = Depends(get_current_user)):
    """
    Submits an options order consisting of multiple legs to the chosen brokerage backend.
    """
    try:
        # In a real app, we extract user_id from token to fetch API keys
        user_id = current_user.id if current_user else 1
        
        response = await broker_service.execute_order(req, user_id)
        return response
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
