import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { User } from "@/lib/types";

// ── Auth store ────────────────────────────────────────────────────────────────
interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  setUser: (user: User | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      setUser: (user) => set({ user, isAuthenticated: !!user }),
      logout: () => set({ user: null, isAuthenticated: false }),
    }),
    { name: "oi:auth" }
  )
);

// ── UI store ──────────────────────────────────────────────────────────────────
interface UIState {
  sidebarCollapsed: boolean;
  activeWatchlistId: string | null;
  cmdPaletteOpen: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  setActiveWatchlistId: (id: string | null) => void;
  setCmdPaletteOpen: (v: boolean) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      activeWatchlistId: null,
      cmdPaletteOpen: false,
      setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
      setActiveWatchlistId: (id) => set({ activeWatchlistId: id }),
      setCmdPaletteOpen: (v) => set({ cmdPaletteOpen: v }),
    }),
    { name: "oi:ui", partialize: (s) => ({ sidebarCollapsed: s.sidebarCollapsed, activeWatchlistId: s.activeWatchlistId }) }
  )
);

// ── Feed filter store ─────────────────────────────────────────────────────────
interface FeedFilters {
  minConfidence: number;
  direction: "all" | "bullish" | "bearish" | "neutral";
  symbol: string;
  setMinConfidence: (v: number) => void;
  setDirection: (v: FeedFilters["direction"]) => void;
  setSymbol: (v: string) => void;
  reset: () => void;
}

export const useFeedFilters = create<FeedFilters>()((set) => ({
  minConfidence: 0,
  direction: "all",
  symbol: "",
  setMinConfidence: (v) => set({ minConfidence: v }),
  setDirection: (v) => set({ direction: v }),
  setSymbol: (v) => set({ symbol: v }),
  reset: () => set({ minConfidence: 0, direction: "all", symbol: "" }),
}));

// ── Watchlist store (local-first, persisted) ──────────────────────────────────
interface WatchlistState {
  symbols: string[];
  addSymbol: (symbol: string) => void;
  removeSymbol: (symbol: string) => void;
  setSymbols: (symbols: string[]) => void;
  hasSymbol: (symbol: string) => boolean;
}

export const useWatchlistStore = create<WatchlistState>()(
  persist(
    (set, get) => ({
      symbols: ["AAPL", "NVDA", "SPY", "TSLA", "AMZN"],
      addSymbol: (symbol) => {
        const s = symbol.trim().toUpperCase();
        if (s && !get().symbols.includes(s)) {
          set((state) => ({ symbols: [...state.symbols, s] }));
        }
      },
      removeSymbol: (symbol) =>
        set((state) => ({ symbols: state.symbols.filter((s) => s !== symbol) })),
      setSymbols: (symbols) => set({ symbols }),
      hasSymbol: (symbol) => get().symbols.includes(symbol.toUpperCase()),
    }),
    { name: "oi:watchlist" }
  )
);
