"""SQLModel ORM models — import all here so Alembic can detect them."""
from app.models.user import User  # noqa: F401
from app.models.watchlist import Watchlist, WatchlistSymbol  # noqa: F401
from app.models.market import MarketSnapshot, OptionsChain, OptionsContract  # noqa: F401
from app.models.recommendation import Recommendation, RecommendationFactorScore  # noqa: F401
from app.models.portfolio import Position, PortfolioSnapshot, GreeksSnapshot  # noqa: F401
from app.models.journal import JournalEntry, JournalTag  # noqa: F401
from app.models.score_profile import ScoreWeightProfile  # noqa: F401
from app.models.csv_import import CSVImportJob  # noqa: F401
from app.models.ai_pattern import AIPatternSummary  # noqa: F401
