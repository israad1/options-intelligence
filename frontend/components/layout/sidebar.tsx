"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3, BookOpen, LineChart,
  Settings, ShieldAlert, TrendingUp, Zap,
  Command, Activity, Calendar, FlaskConical,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/lib/stores";
import { useQuery } from "@tanstack/react-query";
import { portfolioApi } from "@/lib/api/portfolio";
import { recommendationsApi } from "@/lib/api/recommendations";
import { useState } from "react";

const NAV_ITEMS = [
  { href: "/",           label: "Dashboard",       icon: BarChart3,     shortcut: "G D" },
  { href: "/feed",       label: "Opportunities",   icon: Zap,           shortcut: "G F", liveCount: true },
  { href: "/flow",       label: "Unusual Flow",    icon: Activity,      shortcut: "G L" },
  { href: "/volatility", label: "Volatility Lab",  icon: FlaskConical,  shortcut: "G V" },
  { href: "/earnings",   label: "Earnings",        icon: Calendar,      shortcut: "G E" },
  { href: "/portfolio",  label: "Portfolio Risk",  icon: ShieldAlert,   shortcut: "G P", riskBadge: true },
  { href: "/journal",    label: "Trade Journal",   icon: BookOpen,      shortcut: "G J" },
  { href: "/simulator",  label: "Simulator",       icon: LineChart,     shortcut: "G S" },
] as const;

export function Sidebar() {
  const pathname = usePathname();
  const { setCmdPaletteOpen } = useUIStore();
  const router = useRouter();
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<{ label: string; y: number } | null>(null);

  const { data: feedData } = useQuery({
    queryKey: ["recommendations", "feed", { page: 1, pageSize: 1 }],
    queryFn: () => recommendationsApi.getFeed({ page: 1, page_size: 1 }),
    staleTime: 60_000,
    refetchInterval: 30_000,
  });
  const { data: portfolioData } = useQuery({
    queryKey: ["portfolio", "summary"],
    queryFn: portfolioApi.getSummary,
    staleTime: 60_000,
    refetchInterval: 60_000,
  });

  const feedCount = feedData?.total ?? 0;
  const riskFlagCount = portfolioData?.risk_flags?.length ?? 0;

  return (
    <aside
      className="relative flex flex-col h-screen"
      style={{
        width: 64,
        background: "hsl(var(--surface-0))",
        boxShadow: "var(--shadow-neu-flat)",
        borderRight: "1px solid rgba(255,255,255,0.5)",
        flexShrink: 0,
      }}
    >
      {/* Subtle right edge accent */}
      <div
        className="absolute inset-y-0 right-0 w-px pointer-events-none"
        style={{
          background: "linear-gradient(180deg, transparent 0%, rgba(0,113,227,0.18) 40%, rgba(0,113,227,0.28) 50%, rgba(0,113,227,0.18) 60%, transparent 100%)",
          opacity: 0.5,
        }}
      />

      {/* Logo */}
      <div
        className="flex items-center justify-center h-16 shrink-0"
        style={{ borderBottom: "1px solid rgba(0,0,0,0.07)" }}
      >
        <div
          className="flex items-center justify-center w-9 h-9 rounded-xl transition-all duration-200 hover:scale-105 cursor-pointer"
          style={{
            background: "hsl(var(--surface-0))",
            boxShadow: "var(--shadow-neu-flat)",
            border: "1px solid rgba(255,255,255,0.5)",
          }}
          onClick={() => router.push("/")}
          title="Options Intelligence"
        >
          <TrendingUp className="w-4 h-4 text-[hsl(var(--accent))]" strokeWidth={2.5} />
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 flex flex-col items-center py-3 gap-1 overflow-y-auto">
        {/* Tooltip portal */}
        {tooltip && (
          <div
            className="fixed z-50 pointer-events-none"
            style={{
              left: 72,
              top: tooltip.y - 14,
              background: "hsl(var(--foreground))",
              color: "white",
              padding: "4px 10px",
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 600,
              whiteSpace: "nowrap",
              boxShadow: "0 4px 16px rgba(0,0,0,0.18)",
            }}
          >
            {tooltip.label}
          </div>
        )}

        {NAV_ITEMS.map((navItem) => {
          const { href, label, icon: Icon } = navItem;
          const liveCount = (navItem as any).liveCount;
          const riskBadge = (navItem as any).riskBadge;
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          const showLive = liveCount && feedCount > 0;
          const showRisk = riskBadge && riskFlagCount > 0;

          return (
            <div key={href} className="relative group w-full flex justify-center">
              <Link
                href={href}
                onMouseEnter={(e) => {
                  setHoveredItem(href);
                  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
                  setTooltip({ label, y: rect.top + rect.height / 2 });
                }}
                onMouseLeave={() => { setHoveredItem(null); setTooltip(null); }}
                className={cn(
                  "relative flex items-center justify-center w-10 h-10 rounded-xl transition-all duration-200",
                  active
                    ? "text-[hsl(211_100%_44%)]"
                    : "text-[hsl(0_0%_45%)] hover:text-[hsl(0_0%_12%)]"
                )}
                style={{
                  background: active
                    ? "hsl(var(--surface-0))"
                    : hoveredItem === href
                    ? "hsl(var(--surface-0))"
                    : "transparent",
                  boxShadow: active
                    ? "var(--shadow-neu-pressed)"
                    : hoveredItem === href
                    ? "var(--shadow-neu-sm)"
                    : "none",
                  transform: hoveredItem === href && !active ? "scale(1.06)" : "scale(1)",
                }}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.75} />

                {active && (
                  <span
                    className="absolute -right-0.5 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-full"
                    style={{
                      background: "hsl(211 100% 44%)",
                      boxShadow: "0 0 6px rgba(0,113,227,0.6)",
                    }}
                  />
                )}

                {showLive && (
                  <span
                    className="absolute -top-1 -right-1 flex items-center justify-center w-4 h-4 rounded-full text-[9px] font-bold text-white tabular-nums"
                    style={{ background: "hsl(211 100% 44%)", boxShadow: "0 0 5px rgba(0,113,227,0.5)" }}
                  >
                    {feedCount > 99 ? "99+" : feedCount}
                  </span>
                )}

                {showRisk && !showLive && (
                  <span
                    className={cn(
                      "absolute -top-1 -right-1 w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold text-white",
                      riskFlagCount >= 3 ? "bg-[hsl(5_80%_48%)]" : "bg-[hsl(38_90%_42%)]"
                    )}
                    style={{ boxShadow: `0 0 5px ${riskFlagCount >= 3 ? "rgba(214,58,42,0.5)" : "rgba(194,122,14,0.5)"}` }}
                  >
                    {riskFlagCount}
                  </span>
                )}
              </Link>
            </div>
          );
        })}
      </nav>

      {/* Divider */}
      <div className="mx-4" style={{ height: "1px", background: "rgba(0,0,0,0.07)" }} />

      {/* Bottom actions */}
      <div className="flex flex-col items-center py-3 gap-1">
        <button
          onClick={() => setCmdPaletteOpen(true)}
          title="Command Palette (⌘K)"
          className="flex items-center justify-center w-10 h-10 rounded-xl transition-all duration-200 text-[hsl(0_0%_45%)] hover:text-[hsl(0_0%_12%)] hover:scale-105"
          style={{ background: "transparent" }}
          onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = "rgba(0,0,0,0.05)")}
          onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = "transparent")}
        >
          <Command className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </button>

        <Link
          href="/settings"
          title="Settings"
          className={cn(
            "flex items-center justify-center w-10 h-10 rounded-xl transition-all duration-200 hover:scale-105",
            pathname.startsWith("/settings")
              ? "text-[hsl(211_100%_44%)]" : "text-[hsl(0_0%_45%)] hover:text-[hsl(0_0%_12%)]"
          )}
          style={{
            background: pathname.startsWith("/settings") ? "rgba(0,113,227,0.10)" : "transparent",
          }}
          onMouseEnter={(e) => {
            if (!pathname.startsWith("/settings"))
              (e.currentTarget as HTMLElement).style.background = "rgba(0,0,0,0.05)";
          }}
          onMouseLeave={(e) => {
            if (!pathname.startsWith("/settings"))
              (e.currentTarget as HTMLElement).style.background = "transparent";
          }}
        >
          <Settings className="w-[18px] h-[18px]" strokeWidth={1.75} />
        </Link>
      </div>
    </aside>
  );
}
