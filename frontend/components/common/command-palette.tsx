"use client";

/**
 * Command Palette — Cmd+K / Ctrl+K global interface.
 *
 * Categories:
 *   Navigate  — jump to any page instantly
 *   Actions   — scan symbol, generate recommendation, log trade
 *   Feed      — search the live opportunity feed
 *
 * Keyboard: ↑↓ to navigate, Enter to select, Esc to close.
 */

import {
  useEffect, useRef, useState, useCallback, useMemo,
} from "react";
import { useRouter } from "next/navigation";
import {
  BarChart3, BookOpen, LineChart, Settings, ShieldAlert,
  Zap, Search, ArrowRight, Command, TrendingUp,
  RefreshCw, Edit3, PlusCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { recommendationsApi } from "@/lib/api/recommendations";

// ─── Types ───────────────────────────────────────────────────────────────────

interface CommandItem {
  id: string;
  label: string;
  description?: string;
  icon: React.ElementType;
  shortcut?: string;
  category: "navigate" | "action" | "feed";
  action: () => void;
  keywords?: string[];
}

// ─── Static commands ─────────────────────────────────────────────────────────

function useStaticCommands(
  router: ReturnType<typeof useRouter>,
  onClose: () => void,
  scanSymbol: (symbol: string) => void,
): CommandItem[] {
  return useMemo(() => [
    {
      id: "nav-dashboard",
      label: "Dashboard",
      description: "Overview, watchlist, alerts",
      icon: BarChart3,
      shortcut: "G D",
      category: "navigate" as const,
      action: () => { router.push("/"); onClose(); },
      keywords: ["home", "overview"],
    },
    {
      id: "nav-feed",
      label: "Opportunity Feed",
      description: "Live scored recommendations",
      icon: Zap,
      shortcut: "G F",
      category: "navigate" as const,
      action: () => { router.push("/feed"); onClose(); },
      keywords: ["feed", "recommendations", "opportunities"],
    },
    {
      id: "nav-portfolio",
      label: "Portfolio Risk",
      description: "Greeks, positions, hedges",
      icon: ShieldAlert,
      shortcut: "G P",
      category: "navigate" as const,
      action: () => { router.push("/portfolio"); onClose(); },
      keywords: ["portfolio", "positions", "greeks", "risk"],
    },
    {
      id: "nav-journal",
      label: "Trade Journal",
      description: "Log, review, AI pattern analysis",
      icon: BookOpen,
      shortcut: "G J",
      category: "navigate" as const,
      action: () => { router.push("/journal"); onClose(); },
      keywords: ["journal", "log", "trades", "history"],
    },
    {
      id: "nav-simulator",
      label: "Simulator",
      description: "Paper trading sandbox",
      icon: LineChart,
      shortcut: "G S",
      category: "navigate" as const,
      action: () => { router.push("/simulator"); onClose(); },
      keywords: ["simulator", "paper", "sandbox"],
    },
    {
      id: "nav-settings",
      label: "Settings",
      description: "Profile, weights, notifications",
      icon: Settings,
      shortcut: "G ,",
      category: "navigate" as const,
      action: () => { router.push("/settings"); onClose(); },
      keywords: ["settings", "profile", "preferences"],
    },
  ], [router, onClose]);
}

// ─── Component ───────────────────────────────────────────────────────────────

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  navigate: "Navigate",
  action:   "Actions",
  feed:     "Feed",
};

function highlight(text: string, query: string): React.ReactNode {
  if (!query.trim()) return text;
  const idx = text.toLowerCase().indexOf(query.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-accent-electric/20 text-accent-electric not-italic">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  );
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [symbolInput, setSymbolInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const scanMutation = useMutation({
    mutationFn: (sym: string) =>
      recommendationsApi.generate(sym.toUpperCase(), true),
    onSuccess: (rec) => {
      qc.invalidateQueries({ queryKey: ["recommendations"] });
      router.push(`/trade/${rec.id}`);
      onClose();
    },
  });

  const staticCommands = useStaticCommands(
    router,
    onClose,
    (sym) => scanMutation.mutate(sym),
  );

  // Dynamic action commands
  const actionCommands: CommandItem[] = useMemo(() => {
    const cmds: CommandItem[] = [
      {
        id: "action-log",
        label: "Log New Trade",
        description: "Add a journal entry manually",
        icon: Edit3,
        category: "action",
        action: () => { router.push("/journal?action=new"); onClose(); },
        keywords: ["log", "add", "journal", "entry"],
      },
      {
        id: "action-refresh",
        label: "Refresh Feed",
        description: "Re-score all watchlist symbols",
        icon: RefreshCw,
        category: "action",
        action: () => {
          qc.invalidateQueries({ queryKey: ["recommendations"] });
          onClose();
        },
        keywords: ["refresh", "reload", "scan", "rescore"],
      },
    ];

    // If query looks like a ticker, add a scan action
    const tickerPattern = /^[A-Z]{1,5}$/i;
    const trimmed = query.trim().toUpperCase();
    if (tickerPattern.test(trimmed) && trimmed.length >= 1) {
      cmds.unshift({
        id: `scan-${trimmed}`,
        label: `Scan ${trimmed}`,
        description: `Generate a recommendation for ${trimmed}`,
        icon: TrendingUp,
        category: "action",
        action: () => scanMutation.mutate(trimmed),
        keywords: [trimmed],
      });
    }
    return cmds;
  }, [query, router, qc, onClose, scanMutation]);

  const allCommands = useMemo(() => [
    ...staticCommands,
    ...actionCommands,
  ], [staticCommands, actionCommands]);

  // Filter by query
  const filtered = useMemo(() => {
    if (!query.trim()) return allCommands;
    const q = query.toLowerCase();
    return allCommands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.description?.toLowerCase().includes(q) ||
        cmd.keywords?.some((k) => k.toLowerCase().includes(q))
    );
  }, [allCommands, query]);

  // Group by category
  const grouped = useMemo(() => {
    const groups: Record<string, CommandItem[]> = {};
    for (const cmd of filtered) {
      if (!groups[cmd.category]) groups[cmd.category] = [];
      groups[cmd.category].push(cmd);
    }
    return groups;
  }, [filtered]);

  const flatList = useMemo(() => filtered, [filtered]);

  // Reset active on filter change
  useEffect(() => { setActiveIdx(0); }, [query]);

  // Focus input on open
  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  // Keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, flatList.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      flatList[activeIdx]?.action();
    } else if (e.key === "Escape") {
      onClose();
    }
  }, [flatList, activeIdx, onClose]);

  // Scroll active item into view
  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-idx="${activeIdx}"]`);
    el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeIdx]);

  if (!open) return null;

  return (
    <div
      className="cmd-overlay"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="cmd-panel animate-cmd-in">
        {/* Search input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search or type a ticker to scan..."
            className="flex-1 bg-transparent text-sm font-mono text-foreground placeholder:text-muted-foreground/50 outline-none"
            autoComplete="off"
            spellCheck={false}
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="text-muted-foreground hover:text-foreground text-2xs font-mono transition-colors"
            >
              Clear
            </button>
          )}
          <kbd className="kbd">Esc</kbd>
        </div>

        {/* Results */}
        <div
          ref={listRef}
          className="max-h-[380px] overflow-y-auto"
        >
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-xs font-mono text-muted-foreground">
                No results for &ldquo;{query}&rdquo;
              </p>
              {/^[A-Z]{1,5}$/i.test(query.trim()) && (
                <p className="text-2xs font-mono text-muted-foreground/50 mt-1">
                  Press Enter to scan {query.toUpperCase()} →
                </p>
              )}
            </div>
          ) : (
            Object.entries(grouped).map(([category, items]) => {
              let globalOffset = 0;
              for (const [cat, catItems] of Object.entries(grouped)) {
                if (cat === category) break;
                globalOffset += catItems.length;
              }
              return (
                <div key={category}>
                  <div className="px-4 pt-3 pb-1">
                    <span className="text-2xs font-bold uppercase tracking-widest text-muted-foreground/50">
                      {CATEGORY_LABELS[category] || category}
                    </span>
                  </div>
                  {items.map((cmd, localIdx) => {
                    const idx = globalOffset + localIdx;
                    const isActive = idx === activeIdx;
                    return (
                      <button
                        key={cmd.id}
                        data-idx={idx}
                        onClick={cmd.action}
                        onMouseEnter={() => setActiveIdx(idx)}
                        className={cn(
                          "w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors",
                          isActive
                            ? "bg-accent-electric/8 text-foreground"
                            : "text-foreground/80 hover:text-foreground"
                        )}
                      >
                        <div className={cn(
                          "w-7 h-7 flex items-center justify-center border shrink-0 transition-colors",
                          isActive
                            ? "border-accent-electric/40 text-accent-electric bg-accent-electric/10"
                            : "border-border text-muted-foreground"
                        )}>
                          {scanMutation.isPending && cmd.id.startsWith("scan-") ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <cmd.icon className="w-3.5 h-3.5" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-medium font-mono">
                            {highlight(cmd.label, query)}
                          </div>
                          {cmd.description && (
                            <div className="text-2xs font-mono text-muted-foreground truncate">
                              {cmd.description}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {cmd.shortcut?.split(" ").map((k, i) => (
                            <kbd key={i} className="kbd">{k}</kbd>
                          ))}
                          {isActive && <ArrowRight className="w-3 h-3 text-accent-electric" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-border">
          <div className="flex items-center gap-3 text-2xs font-mono text-muted-foreground/50">
            <span><kbd className="kbd">↑↓</kbd> Navigate</span>
            <span><kbd className="kbd">↵</kbd> Select</span>
            <span><kbd className="kbd">Esc</kbd> Close</span>
          </div>
          <div className="flex items-center gap-1 text-2xs font-mono text-muted-foreground/40">
            <Command className="w-3 h-3" />
            <span>K</span>
          </div>
        </div>
      </div>
    </div>
  );
}

