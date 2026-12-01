"""
Broker CSV parser for trade import.
Supports: TastyTrade, TD Ameritrade/Schwab, IBKR.
Converts broker trade rows into JournalEntry-compatible dicts.
"""
from __future__ import annotations
import csv
import io
from datetime import date, datetime
from typing import Any

BROKER_SIGNATURES = {
    "tastytrade": {"Date", "Type", "Sub Type", "Action", "Symbol", "Instrument Type", "Description", "Value", "Quantity", "Average Price"},
    "td_ameritrade": {"DATE", "TRANSACTION ID", "DESCRIPTION", "QUANTITY", "SYMBOL", "PRICE", "COMMISSION", "AMOUNT"},
    "schwab": {"Date", "Action", "Symbol", "Description", "Quantity", "Price", "Fees & Comm", "Amount"},
    "ibkr": {"ClientAccountID", "AccountAlias", "Model", "CurrencyPrimary", "AssetClass", "Symbol", "Description", "Conid", "SecurityID", "DateTime", "TradeDate", "Quantity", "TradePrice", "TradeMoney", "Proceeds", "Taxes", "IBCommission", "IBCommissionCurrency", "ClosePrice", "OpenCloseIndicator", "Notes/Codes", "CostBasis", "FifoPnlRealized", "CapitalGainsPnl", "ForexPnlRealized", "MtmPnl"},
}

def detect_broker_format(headers: set[str]) -> str:
    """Detect broker by matching header signatures."""
    for broker, signature in BROKER_SIGNATURES.items():
        if len(signature.intersection(headers)) >= len(signature) * 0.7:
            return broker
    return "unknown"

def parse_csv_content(content: str) -> tuple[str, list[dict[str, Any]], list[str]]:
    """
    Parse CSV content into journal-compatible records.
    Returns: (broker_format, records, errors)
    Each record has keys matching JournalEntry fields.
    """
    reader = csv.DictReader(io.StringIO(content))
    headers = set(reader.fieldnames or [])
    broker = detect_broker_format(headers)

    records = []
    errors = []

    rows = list(reader)

    if broker == "tastytrade":
        records, errors = _parse_tastytrade(rows)
    elif broker in ("td_ameritrade", "schwab"):
        records, errors = _parse_td_schwab(rows, broker)
    elif broker == "ibkr":
        records, errors = _parse_ibkr(rows)
    else:
        # Generic fallback: try common column names
        records, errors = _parse_generic(rows, headers)

    return broker, records, errors

def _parse_tastytrade(rows: list[dict]) -> tuple[list[dict], list[str]]:
    records = []
    errors = []
    # Group by trade description to pair open/close
    for i, row in enumerate(rows):
        try:
            action = (row.get("Action") or "").strip()
            if action not in ("BUY_TO_OPEN", "SELL_TO_OPEN", "BUY_TO_CLOSE", "SELL_TO_CLOSE"):
                continue

            symbol = _extract_underlying(row.get("Symbol", ""))
            instrument_type = row.get("Instrument Type", "Equity Option")
            if "option" not in instrument_type.lower():
                continue

            value = _parse_float(row.get("Value", "0"))
            quantity = _parse_float(row.get("Quantity", "1")) or 1
            avg_price = _parse_float(row.get("Average Price", "0"))

            entry_date = _parse_date(row.get("Date", ""))
            description = row.get("Description", "")

            # Determine if this is opening or closing
            is_open = "OPEN" in action

            # Estimate option type from description
            strategy_type = _infer_strategy_from_description(description, action)

            record = {
                "symbol": symbol,
                "entry_date": entry_date or date.today().isoformat(),
                "strategy_type": strategy_type,
                "actual_entry_price": abs(avg_price),
                "actual_size": abs(quantity),
                "planned_structure": description[:200] if description else None,
                "execution_notes": f"Imported from TastyTrade. Action: {action}",
                "outcome": None,  # Will be matched on close
                "pnl_usd": value if not is_open else None,
                "tags": ["imported", "tastytrade"],
            }
            records.append(record)
        except Exception as e:
            errors.append(f"Row {i+1}: {str(e)}")
    return records, errors

def _parse_td_schwab(rows: list[dict], broker: str) -> tuple[list[dict], list[str]]:
    records = []
    errors = []
    for i, row in enumerate(rows):
        try:
            symbol_col = "SYMBOL" if broker == "td_ameritrade" else "Symbol"
            date_col = "DATE" if broker == "td_ameritrade" else "Date"
            desc_col = "DESCRIPTION" if broker == "td_ameritrade" else "Description"
            amount_col = "AMOUNT" if broker == "td_ameritrade" else "Amount"
            qty_col = "QUANTITY" if broker == "td_ameritrade" else "Quantity"
            price_col = "PRICE" if broker == "td_ameritrade" else "Price"

            symbol_raw = row.get(symbol_col, "")
            if not symbol_raw or "OPTION" not in (row.get(desc_col, "")).upper() and len(symbol_raw) > 6:
                continue

            symbol = _extract_underlying(symbol_raw)
            amount = _parse_float(row.get(amount_col, "0"))
            qty = _parse_float(row.get(qty_col, "1")) or 1
            price = _parse_float(row.get(price_col, "0"))
            entry_date = _parse_date(row.get(date_col, ""))
            description = row.get(desc_col, "")

            record = {
                "symbol": symbol,
                "entry_date": entry_date or date.today().isoformat(),
                "strategy_type": _infer_strategy_from_description(description, ""),
                "actual_entry_price": abs(price),
                "actual_size": abs(qty),
                "planned_structure": description[:200],
                "execution_notes": f"Imported from {broker.replace('_', ' ').title()}",
                "outcome": None,
                "pnl_usd": amount if amount != 0 else None,
                "tags": ["imported", broker.replace("_", "")],
            }
            records.append(record)
        except Exception as e:
            errors.append(f"Row {i+1}: {str(e)}")
    return records, errors

def _parse_ibkr(rows: list[dict]) -> tuple[list[dict], list[str]]:
    records = []
    errors = []
    for i, row in enumerate(rows):
        try:
            asset_class = row.get("AssetClass", "")
            if asset_class not in ("OPT", "FOP"):
                continue
            symbol = _extract_underlying(row.get("Symbol", ""))
            trade_date = _parse_date(row.get("TradeDate", ""))
            quantity = _parse_float(row.get("Quantity", "1")) or 1
            trade_price = _parse_float(row.get("TradePrice", "0"))
            realized_pnl = _parse_float(row.get("FifoPnlRealized", "0"))
            description = row.get("Description", "")
            open_close = row.get("OpenCloseIndicator", "")

            record = {
                "symbol": symbol,
                "entry_date": trade_date or date.today().isoformat(),
                "strategy_type": _infer_strategy_from_description(description, open_close),
                "actual_entry_price": abs(trade_price),
                "actual_size": abs(quantity),
                "planned_structure": description[:200],
                "execution_notes": "Imported from Interactive Brokers",
                "outcome": "win" if realized_pnl > 0 else "loss" if realized_pnl < 0 else None,
                "pnl_usd": realized_pnl if realized_pnl != 0 else None,
                "tags": ["imported", "ibkr"],
            }
            records.append(record)
        except Exception as e:
            errors.append(f"Row {i+1}: {str(e)}")
    return records, errors

def _parse_generic(rows: list[dict], headers: set[str]) -> tuple[list[dict], list[str]]:
    records = []
    errors = []
    # Try common column name variations
    sym_candidates = ["symbol", "Symbol", "SYMBOL", "ticker", "Ticker", "underlying"]
    date_candidates = ["date", "Date", "DATE", "trade_date", "TradeDate", "entry_date"]
    pnl_candidates = ["pnl", "PnL", "P&L", "realized_pnl", "net_amount", "Amount"]

    sym_col = next((c for c in sym_candidates if c in headers), None)
    date_col = next((c for c in date_candidates if c in headers), None)
    pnl_col = next((c for c in pnl_candidates if c in headers), None)

    if not sym_col:
        return [], ["Could not detect symbol column. Supported brokers: TastyTrade, TD Ameritrade, Schwab, IBKR"]

    for i, row in enumerate(rows):
        try:
            symbol = _extract_underlying(row.get(sym_col, ""))
            if not symbol:
                continue
            entry_date = _parse_date(row.get(date_col, "")) if date_col else date.today().isoformat()
            pnl = _parse_float(row.get(pnl_col, "0")) if pnl_col else None
            record = {
                "symbol": symbol,
                "entry_date": entry_date or date.today().isoformat(),
                "strategy_type": None,
                "execution_notes": "Imported from CSV (generic format)",
                "pnl_usd": pnl,
                "outcome": "win" if pnl and pnl > 0 else "loss" if pnl and pnl < 0 else None,
                "tags": ["imported"],
            }
            records.append(record)
        except Exception as e:
            errors.append(f"Row {i+1}: {str(e)}")
    return records, errors

# ─── Helpers ─────────────────────────────────────────────────────────────────

def _extract_underlying(symbol: str) -> str:
    """Extract underlying ticker from option symbol like 'AAPL 230120C00150000'."""
    if not symbol:
        return ""
    # OCC format: SYMBOL + YYMMDD + C/P + 8-digit strike
    parts = symbol.strip().split()
    if len(parts) >= 1:
        # Take first part which is usually the underlying
        ticker = parts[0].rstrip("0123456789")  # strip trailing digits from leaps etc
        return ticker.upper()[:8]
    return symbol.upper()[:8]

def _parse_float(val: Any) -> float:
    if val is None:
        return 0.0
    if isinstance(val, (int, float)):
        return float(val)
    s = str(val).replace(",", "").replace("$", "").replace("(", "-").replace(")", "").strip()
    try:
        return float(s)
    except (ValueError, TypeError):
        return 0.0

def _parse_date(val: Any) -> str | None:
    if not val:
        return None
    formats = ["%Y-%m-%d", "%m/%d/%Y", "%m/%d/%y", "%Y%m%d", "%d/%m/%Y"]
    s = str(val).strip().split("T")[0].split(" ")[0]
    for fmt in formats:
        try:
            return datetime.strptime(s, fmt).date().isoformat()
        except ValueError:
            continue
    return None

def _infer_strategy_from_description(description: str, action: str) -> str | None:
    desc = (description or "").lower()
    if "iron condor" in desc or "iron_condor" in desc:
        return "iron_condor"
    if "straddle" in desc:
        return "long_straddle"
    if "strangle" in desc:
        return "short_strangle"
    if "covered call" in desc:
        return "covered_call"
    if "cash-secured put" in desc or "cash secured put" in desc:
        return "cash_secured_put"
    if "call spread" in desc:
        if "buy" in action.lower() or "debit" in desc:
            return "bull_call_spread"
        return "bear_call_spread"
    if "put spread" in desc:
        if "sell" in action.lower() or "credit" in desc:
            return "bull_put_spread"
        return "bear_put_spread"
    if " call" in desc or desc.endswith("call"):
        return "long_call"
    if " put" in desc or desc.endswith("put"):
        return "long_put"
    return None
