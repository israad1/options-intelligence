from fastapi import APIRouter

from app.api.v1 import auth, journal, market, portfolio, recommendations, watchlist
from app.api.v1 import score_profiles, csv_import, simulator, execution

api_router = APIRouter()

api_router.include_router(auth.router)
api_router.include_router(recommendations.router)
api_router.include_router(portfolio.router)
api_router.include_router(journal.router)
api_router.include_router(watchlist.router)
api_router.include_router(market.router)
api_router.include_router(score_profiles.router)
api_router.include_router(csv_import.router)
api_router.include_router(simulator.router, prefix="/simulator", tags=["simulator"])
api_router.include_router(execution.router, prefix="/execute", tags=["execution"])
