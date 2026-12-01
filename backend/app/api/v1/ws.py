import asyncio
import json
import random
from typing import Dict, Set

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
import structlog

logger = structlog.get_logger()

ws_router = APIRouter()

# Connection manager to handle active websocket connections
class ConnectionManager:
    def __init__(self):
        # map of symbol -> set of active websockets
        self.active_connections: Dict[str, Set[WebSocket]] = {}
        self.running_tasks: Dict[str, asyncio.Task] = {}

    async def connect(self, websocket: WebSocket, symbol: str):
        await websocket.accept()
        symbol = symbol.upper()
        if symbol not in self.active_connections:
            self.active_connections[symbol] = set()
        
        self.active_connections[symbol].add(websocket)
        logger.info(f"Client connected to stream: {symbol}")
        
        # Start broadcasting if this is the first client for this ticker
        if symbol not in self.running_tasks or self.running_tasks[symbol].done():
            self.running_tasks[symbol] = asyncio.create_task(self._broadcast_loop(symbol))

    def disconnect(self, websocket: WebSocket, symbol: str):
        symbol = symbol.upper()
        if symbol in self.active_connections:
            self.active_connections[symbol].discard(websocket)
            logger.info(f"Client disconnected from stream: {symbol}")
            # If no more clients, kill the broadcast loop to save resources
            if not self.active_connections[symbol]:
                if symbol in self.running_tasks:
                    self.running_tasks[symbol].cancel()
                    del self.running_tasks[symbol]
                del self.active_connections[symbol]

    async def _broadcast_loop(self, symbol: str):
        """Simulates sub-second live streaming options chain NBBO updates."""
        try:
            # Generate a baseline mock options chain for this symbol
            base_price = 150.0 if symbol != "SPY" else 520.0
            strikes = [base_price + (i * 2.5) for i in range(-5, 6)]
            
            chain = []
            for strike in strikes:
                # Calls
                chain.append({
                    "contract": f"{symbol}240419C{int(strike*1000)}",
                    "type": "call",
                    "strike": strike,
                    "bid": random.uniform(1.0, 10.0),
                    "ask": random.uniform(1.1, 10.5),
                    "vol": random.randint(10, 500),
                    "iv": random.uniform(0.2, 0.6)
                })
                # Puts
                chain.append({
                    "contract": f"{symbol}240419P{int(strike*1000)}",
                    "type": "put",
                    "strike": strike,
                    "bid": random.uniform(1.0, 10.0),
                    "ask": random.uniform(1.1, 10.5),
                    "vol": random.randint(10, 500),
                    "iv": random.uniform(0.2, 0.6)
                })

            while symbol in self.active_connections and self.active_connections[symbol]:
                # Mutate 1-3 random contracts to simulate live ticking
                num_mutations = random.randint(1, 3)
                updates = []
                for _ in range(num_mutations):
                    idx = random.randint(0, len(chain) - 1)
                    c = chain[idx]
                    
                    # Tick bid/ask
                    tick_dir = random.choice([-1, 1]) * 0.05
                    c["bid"] = max(0.01, c["bid"] + tick_dir)
                    c["ask"] = max(c["bid"] + 0.01, c["ask"] + tick_dir)
                    c["vol"] += random.randint(0, 5)
                    
                    updates.append(c)

                # Send multi-tick update to all subscribed clients
                message = json.dumps({"type": "quotes", "symbol": symbol, "data": updates})
                
                # Create a list of sockets to remove if sending fails
                dead_sockets = []
                for ws in self.active_connections[symbol]:
                    try:
                        await ws.send_text(message)
                    except Exception:
                        dead_sockets.append(ws)
                
                for ws in dead_sockets:
                    self.disconnect(ws, symbol)
                    
                # sleep exactly like a high-frequency websocket
                await asyncio.sleep(random.uniform(0.2, 0.8))
                
        except asyncio.CancelledError:
            logger.info(f"Broadcast loop cancelled for {symbol}")
        except Exception as e:
            logger.error(f"Error in broadcast loop for {symbol}: {e}")


manager = ConnectionManager()


@ws_router.websocket("/market/stream/{symbol}")
async def websocket_market_endpoint(websocket: WebSocket, symbol: str):
    await manager.connect(websocket, symbol)
    try:
        while True:
            # We don't expect the client to send much, but we keep the read loop open
            # so we detect disconnects instantly.
            data = await websocket.receive_text()
            # Handle possible client commands like {"action": "ping"}
            if data == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        manager.disconnect(websocket, symbol)
