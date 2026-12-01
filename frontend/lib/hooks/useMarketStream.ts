import { useEffect, useState, useRef, useCallback } from "react";

export interface OptionQuote {
  contract: string;
  type: "call" | "put";
  strike: number;
  bid: number;
  ask: number;
  vol: number;
  iv: number;
}

export type QuoteUpdateMap = Record<string, OptionQuote>;

export function useMarketStream(symbol: string | null) {
  const [quotes, setQuotes] = useState<QuoteUpdateMap>({});
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  const connect = useCallback(() => {
    if (!symbol) return;
    
    // Close existing
    if (wsRef.current) {
      wsRef.current.close();
    }

    // Connect to local backend WS
    const wsUrl = `ws://localhost:8000/api/v1/ws/market/stream/${symbol}`;
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      setIsConnected(true);
      console.log(`Connected to market stream: ${symbol}`);
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === "quotes" && payload.symbol === symbol.toUpperCase()) {
          const updates: OptionQuote[] = payload.data;
          
          setQuotes((prev) => {
            const next = { ...prev };
            for (const upd of updates) {
              next[upd.contract] = upd;
            }
            return next;
          });
        }
      } catch (err) {
        console.error("Failed to parse WS message", err);
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
      console.log(`Disconnected from market stream: ${symbol}`);
      // Simple exponential backoff or auto-reconnect could go here
    };

    wsRef.current = ws;
  }, [symbol]);

  useEffect(() => {
    setQuotes({});
    connect();
    
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  // Provide a ref-based previous state to help components detect "up ticks" and "down ticks" for flashing colors
  const prevQuotesRef = useRef<QuoteUpdateMap>({});
  
  useEffect(() => {
    prevQuotesRef.current = quotes;
  }, [quotes]);

  return { quotes, previousQuotes: prevQuotesRef.current, isConnected };
}
