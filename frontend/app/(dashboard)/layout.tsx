"use client";

import { useEffect } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { CommandPalette } from "@/components/common/command-palette";
import { useUIStore } from "@/lib/stores";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { cmdPaletteOpen, setCmdPaletteOpen } = useUIStore();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCmdPaletteOpen(!cmdPaletteOpen);
      }
      if (e.key === "Escape" && cmdPaletteOpen) {
        setCmdPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [cmdPaletteOpen, setCmdPaletteOpen]);

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ background: "hsl(var(--bg))" }}
    >
      <Sidebar />
      <div
        className="flex-1 flex flex-col min-w-0 overflow-hidden animate-reveal-up"
        style={{
          background: "hsl(var(--bg))",
          backgroundImage: "radial-gradient(ellipse at 80% 0%, rgba(0,113,227,0.04) 0%, transparent 60%)",
        }}
      >
        {children}
      </div>
      <CommandPalette open={cmdPaletteOpen} onClose={() => setCmdPaletteOpen(false)} />
    </div>
  );
}
