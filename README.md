<div align="center">

<br />

<img src="https://img.shields.io/badge/Status-Live-30D158?style=flat-square&labelColor=1C1C1E" />
<img src="https://img.shields.io/badge/License-MIT-0071E3?style=flat-square&labelColor=1C1C1E" />
<img src="https://img.shields.io/badge/Stack-Next.js_·_FastAPI_·_PostgreSQL-86868B?style=flat-square&labelColor=1C1C1E" />

<br /><br />

```
  ██████╗ ██████╗ ████████╗██╗ ██████╗ ███╗   ██╗███████╗     █████╗ ██╗
 ██╔═══██╗██╔══██╗╚══██╔══╝██║██╔═══██╗████╗  ██║██╔════╝    ██╔══██╗██║
 ██║   ██║██████╔╝   ██║   ██║██║   ██║██╔██╗ ██║███████╗    ███████║██║
 ██║   ██║██╔═══╝    ██║   ██║██║   ██║██║╚██╗██║╚════██║    ██╔══██║██║
 ╚██████╔╝██║        ██║   ██║╚██████╔╝██║ ╚████║███████║    ██║  ██║██║
  ╚═════╝ ╚═╝        ╚═╝   ╚═╝ ╚═════╝ ╚═╝  ╚═══╝╚══════╝    ╚═╝  ╚═╝╚═╝
```

### **AI-powered options trading intelligence platform**
*Multi-signal scoring · Unusual flow detection · Volatility research · Portfolio risk · Trade journal*

**[→ Live Demo](https://options-intelligence-ai.vercel.app)**

<br />

</div>

---

## What is this?

**Options Intelligence** is a full-stack decision support platform for options traders. It ingests market data, runs a multi-factor AI scoring engine across your entire watchlist, and surfaces the highest-conviction opportunities — with plain-language explanations for every recommendation, real-time Greeks aggregation, and a structured trade journaling system.

It's designed to function as a co-pilot: it doesn't trade for you, but it makes sure you understand the risk, edge, and mechanics of every setup before you enter.

<br />

## Live Demo

**[https://options-intelligence-ai.vercel.app](https://options-intelligence-ai.vercel.app)**

The demo runs with realistic mock data — no account or backend required. Every page is fully interactive.

<br />

## What It Does — Page by Page

### Intelligence Center (Home)
The command center. Shows your top-scored opportunity of the day with a synthetic payoff diagram, portfolio health KPIs (delta, theta, vega, open P&L), a signal heat map across your watchlist (color-coded by AI score), macro context (VIX, SPY, risk-free rate, market session status), and a market regime classifier that labels the current environment as TRENDING_BULL / TRENDING_BEAR / HIGH_VOL / RANGE_BOUND / MIXED.

### Opportunity Feed
A ranked, filterable list of AI-scored options setups across your watchlist. Each row shows the strategy, direction, AI confidence score (0–100), max gain/loss, factor breakdown bars, and a freshness badge. Filters by symbol, direction, strategy type, and minimum score. Includes a score distribution histogram and a "best setup" banner for the highest-conviction signal. One-click **Scan All** runs the full AI pipeline across your entire watchlist sequentially with a live progress bar.

### Unusual Flow Scanner
Detects and visualizes anomalous options activity — large block trades, unusual put/call ratios, buy-pressure spikes. Displays a Treemap heat map (tiles sized by dollar flow, colored by bias), animated KPI counters, and sortable signal cards with buy/sell pressure bars. Click any ticker to open a deep-dive slide panel showing all individual contracts, call/put split chart, and total flow stats.

### Volatility Lab
Research tool for implied volatility analysis. Select any ticker (or press keys 1–8 for quick switching) to see: IV History vs. HV (with rank band shading), Volatility Skew (with ATM reference line), Term Structure, IV Percentile, premium richness rating, and a multi-ticker IV Rank comparison chart. A vol regime gauge classifies the current environment (Compression / Normal / Elevated / Spike) and surfaces a specific strategy recommendation for that regime.

### Earnings Calendar
Tracks upcoming earnings events across your watchlist. Three views: Calendar grid (2-week Mon–Sun layout), List, and Card grid. Each entry shows implied move %, straddle pricing (cheap/pricey), historical beat rate, and a strategy suggestion. Includes a Big Movers panel for the highest-implied-move tickers and a live Straddle Cost Estimator that calculates expected ATM straddle cost from your input price.

### Portfolio Risk
Aggregate risk dashboard for your open positions. Shows a portfolio risk score (0–100 SVG gauge), Greeks overview (delta, gamma, theta, vega) with plain-English tooltips and ±5% sensitivity mini-charts, a diverging scenario analysis chart (P&L at -10% to +10% moves), expiry timeline sorted by DTE with urgency color coding, dismissable risk flag alerts, and automatic hedge suggestions when delta exposure exceeds safe bounds. Add new positions via a full modal form.

### Trade Journal
Structured trade logging with AI-powered process review. Features an equity curve with benchmark line, a GitHub-style P&L calendar heatmap, strategy breakdown win-rate chart, and per-trade cards with expandable detail (thesis, what went right/wrong, lessons). Click **AI Review** on any trade to get a scored analysis with specific improvement suggestions. Export all entries as CSV. New entries via a slide-in panel with emotion tagging.

### Strategy Simulator
Historical strategy backtesting with trade replay. Configure symbol, strategy, date range, initial capital, and DTE. Watch a trade-by-trade replay with play/pause/seek controls and 4 speed settings. Charts include: equity curve with drawdown shading and benchmark, monthly return heatmap, P&L distribution histogram, and an analytics panel (best/worst trade, streak analysis). A what-if panel lets you compare three strategies side by side from the same parameters.

<br />

## Architecture

```
                        ┌─────────────────────────────────┐
                        │         Next.js Frontend         │
                        │    (App Router · TypeScript)     │
                        └──────────────┬──────────────────┘
                                       │ REST API
                        ┌──────────────▼──────────────────┐
                        │         FastAPI Backend          │
                        │     Python 3.11 · Pydantic       │
                        └─────┬─────────────┬──────────────┘
                              │             │
               ┌──────────────▼───┐   ┌────▼─────────────┐
               │    PostgreSQL     │   │      Redis        │
               │  (primary data)  │   │  (cache + queue)  │
               └──────────────────┘   └────┬──────────────┘
                                           │
                        ┌──────────────────▼──────────────┐
                        │         Celery Workers           │
                        │  (async scoring · scheduling)   │
                        └─────────────────────────────────┘
```

**Stack:**

| Layer | Technologies |
|---|---|
| **Frontend** | Next.js 14 (App Router), TypeScript, Tailwind CSS, TanStack Query, Recharts, Zustand |
| **Backend** | FastAPI, SQLAlchemy (async), Alembic, Pydantic v2 |
| **AI / Scoring** | Multi-factor pipeline — momentum, IV rank, open interest, put/call ratio, greeks, earnings proximity |
| **Queue** | Celery + Redis (async scan jobs, scheduled market data refresh) |
| **Database** | PostgreSQL 16 |
| **Deployment** | Vercel (frontend) · Docker Compose (full local stack) |

<br />

## Running Locally

### Prerequisites

- [Docker](https://docs.docker.com/get-docker/) & Docker Compose
- An OpenAI API key (for AI explanations and journal review)
- A market data API key (e.g. Polygon.io or Tradier)

### 1. Clone

```bash
git clone https://github.com/israad1/Options-Trading---AI.git
cd Options-Trading---AI
```

### 2. Configure environment

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

```env
OPENAI_API_KEY=sk-...
MARKET_DATA_API_KEY=...

# Pre-filled — works out of the box with Docker
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/options_intelligence
REDIS_URL=redis://redis:6379/0
SECRET_KEY=change-me-in-production
```

### 3. Start the stack

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend API | http://localhost:8000 |
| API Docs (Swagger) | http://localhost:8000/docs |

### 4. Run migrations

```bash
docker compose exec backend alembic upgrade head
```

<br />

## API Reference

The FastAPI backend auto-generates interactive Swagger docs at `/docs`. Key endpoints:

```
POST /api/v1/auth/register
POST /api/v1/auth/login

GET  /api/v1/recommendations/feed
POST /api/v1/recommendations/generate/{symbol}

GET  /api/v1/portfolio/summary
POST /api/v1/portfolio/positions
DELETE /api/v1/portfolio/positions/{id}

GET  /api/v1/market/regime

GET  /api/v1/journal/
POST /api/v1/journal/
POST /api/v1/journal/{id}/ai-review
```

<br />

## Project Structure

```
Options-Trading---AI/
├── backend/
│   ├── app/
│   │   ├── api/v1/       # Route handlers (recommendations, portfolio, market, journal)
│   │   ├── core/         # Auth, config, security, deps
│   │   ├── models/       # SQLAlchemy ORM models
│   │   ├── schemas/      # Pydantic request/response schemas
│   │   ├── services/     # AI scoring, portfolio, journal business logic
│   │   └── workers/      # Celery tasks + beat scheduler
│   └── migrations/       # Alembic migrations
│
├── frontend/
│   ├── app/(dashboard)/
│   │   ├── page.tsx          # Intelligence Center
│   │   ├── feed/             # Opportunity Feed
│   │   ├── flow/             # Unusual Flow Scanner
│   │   ├── volatility/       # Volatility Lab
│   │   ├── earnings/         # Earnings Calendar
│   │   ├── portfolio/        # Portfolio Risk
│   │   ├── journal/          # Trade Journal
│   │   ├── simulator/        # Strategy Simulator
│   │   └── settings/         # Configuration
│   ├── components/
│   │   ├── layout/           # Sidebar, Topbar, Command Palette
│   │   ├── settings/         # Weight adjuster, profile selector
│   │   └── common/           # Watchlist, notifications
│   └── lib/
│       ├── api/              # Typed API clients with mock fallbacks
│       ├── stores/           # Zustand state (UI, watchlist)
│       └── types/            # Shared TypeScript types
│
└── docker-compose.yml
```

<br />

## Roadmap

- [x] Multi-signal AI scoring engine
- [x] Opportunity feed with live scoring and filtering
- [x] Unusual flow scanner with heat map visualization
- [x] Volatility Lab with IV rank, skew, term structure
- [x] Earnings calendar with straddle analysis
- [x] Portfolio risk — Greeks, scenarios, hedge suggestions
- [x] Trade journal with AI process review
- [x] Strategy Simulator with trade replay
- [x] Market regime classifier
- [x] Custom scoring weight profiles
- [ ] Real-time options chain streaming
- [ ] Broker integration (IBKR, Tastytrade)
- [ ] Mobile app

<br />

## Disclaimer

> **This is a research and paper trading tool only.** No real money is involved. Options trading carries significant risk of loss. This platform provides educational analysis, not financial advice. Always do your own research.

<br />

---

<div align="center">

Built with Next.js, FastAPI &amp; PostgreSQL

<sub>MIT License · Not financial advice</sub>

</div>
