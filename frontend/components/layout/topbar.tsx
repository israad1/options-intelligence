"use client";

import { Bell, Search } from "lucide-react";
import { useUIStore } from "@/lib/stores";
import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";

interface TopbarProps {
  title: string;
  subtitle?: string;
  live?: boolean;
  children?: React.ReactNode;
}

function MarketStatusPill() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const update = () => {
      const now = new Date();
      const day = now.getDay();
      const totalMins = now.getHours() * 60 + now.getMinutes();
      const isWeekday = day >= 1 && day <= 5;
      setIsOpen(isWeekday && totalMins >= 570 && totalMins < 960);
    };
    update();
    const id = setInterval(update, 60_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 rounded-full"
      style={{
        background: isOpen ? "rgba(33,139,77,0.08)" : "rgba(0,0,0,0.05)",
        border: `1px solid ${isOpen ? "rgba(33,139,77,0.18)" : "rgba(0,0,0,0.08)"}`,
      }}
    >
      <span
        className={cn(
          "w-1.5 h-1.5 rounded-full shrink-0",
          isOpen ? "bg-[hsl(140_60%_32%)] animate-pulse-slow" : "bg-[hsl(0_0%_55%)]"
        )}
      />
      <span
        className="text-[11px] font-semibold tracking-wide"
        style={{ color: isOpen ? "hsl(140 60% 32%)" : "hsl(0 0% 45%)" }}
      >
        {isOpen ? "Market Open" : "Market Closed"}
      </span>
    </div>
  );
}

export function Topbar({ title, subtitle, live, children }: TopbarProps) {
  const { setCmdPaletteOpen } = useUIStore();

  return (
    <header
      className="flex items-center justify-between px-6 shrink-0 sticky top-0 z-50 backdrop-blur-md border-b border-white/20"
      style={{
        height: 64,
        background: "rgba(255, 255, 255, 0.4)",
        boxShadow: "0 4px 30px rgba(0, 0, 0, 0.03)",
      }}
    >
      {/* Page identity */}
      <div className="flex items-center gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1
              className="text-[14px] font-bold tracking-tight text-foreground"
              style={{ letterSpacing: "-0.01em" }}
            >
              {title}
            </h1>
            {live && (
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-bull/10 border border-bull/20">
                <span className="w-1.5 h-1.5 rounded-full bg-bull animate-live-dot" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-bull">Live</span>
              </div>
            )}
          </div>
          {subtitle && (
            <p className="text-[11px] font-medium text-muted-foreground/80 mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-4">
        {children}
        <MarketStatusPill />

        <button
          onClick={() => setCmdPaletteOpen(true)}
          className="flex items-center gap-3 px-3.5 h-10 rounded-xl bg-[hsl(var(--surface-0))] shadow-[var(--shadow-neu-sm)] hover:shadow-[var(--shadow-neu-flat)] active:shadow-[var(--shadow-neu-pressed)] transition-all duration-300 group"
        >
          <Search className="w-4 h-4 text-muted-foreground group-hover:text-foreground transition-colors" />
          <span className="text-[12px] font-medium text-muted-foreground group-hover:text-foreground hidden sm:block">Search</span>
          <div className="hidden sm:flex items-center gap-1 ml-1 opacity-40 group-hover:opacity-100 transition-opacity">
            <kbd className="text-[10px] font-bold font-sans">⌘</kbd>
            <kbd className="text-[10px] font-bold font-sans">K</kbd>
          </div>
        </button>

        <button className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-[hsl(var(--surface-0))] shadow-[var(--shadow-neu-sm)] hover:shadow-[var(--shadow-neu-flat)] active:shadow-[var(--shadow-neu-pressed)] text-muted-foreground hover:text-foreground transition-all duration-300">
          <Bell className="w-4 h-4" strokeWidth={2} />
        </button>

        {/* Platform badge instead of user avatar */}
        <div
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold text-white"
          style={{ background: "linear-gradient(135deg, hsl(var(--accent)), hsl(211 100% 55%))" }}
        >
          Options AI
        </div>
      </div>
    </header>
  );
}
