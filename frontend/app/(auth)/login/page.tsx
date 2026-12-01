"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TrendingUp, Eye, EyeOff, ArrowRight, Zap, BarChart2, ShieldCheck, BookOpen, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { authApi } from "@/lib/api/auth";
import { useAuthStore } from "@/lib/stores";
import { cn } from "@/lib/utils";

/* ─── Feature list ──────────────────────────────────────────────────────────── */
const FEATURES = [
  { icon: Zap,         label: "AI Signal Engine",      desc: "Multi-factor confidence scoring on every setup" },
  { icon: BarChart2,   label: "Live Options Feed",      desc: "Real-time opportunity scanning across your watchlist" },
  { icon: ShieldCheck, label: "Portfolio Risk AI",      desc: "Greeks, scenarios & correlation analysis" },
  { icon: BookOpen,    label: "Smart Trade Journal",    desc: "Document trades, get AI review & pattern analysis" },
];

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useAuthStore();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [showPwd, setShowPwd]   = useState(false);
  const [loading, setLoading]   = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "register") {
        await authApi.register({ email, password, username });
        toast.success("Account created — signing you in");
      }
      await authApi.login(email, password);
      const user = await authApi.getMe();
      setUser(user);
      router.push("/");
    } catch (err: any) {
      toast.error(err?.response?.data?.detail ?? "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = (field: string) => ({
    height: "48px",
    padding: "0 16px",
    fontSize: "0.9rem",
    fontWeight: 450,
    letterSpacing: "-0.01em",
    width: "100%",
    outline: "none",
    border: "none",
    borderRadius: "14px",
    color: "hsl(0 0% 8%)",
    background: focusedField === field
      ? "rgba(224,229,236,0.95)"
      : "rgba(224,229,236,0.7)",
    boxShadow: focusedField === field
      ? "inset 4px 4px 8px rgba(163,177,198,0.6), inset -4px -4px 8px rgba(255,255,255,0.7), 0 0 0 2px rgba(0,113,227,0.25)"
      : "inset 4px 4px 8px rgba(163,177,198,0.5), inset -4px -4px 8px rgba(255,255,255,0.6)",
    transition: "box-shadow 0.2s ease, background 0.2s ease",
  });

  return (
    <div
      className="min-h-screen flex items-center justify-center overflow-hidden"
      style={{ background: "hsl(215 24% 90%)" }}
    >
      {/* ── Ambient background blobs ──────────────────────────────────────── */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div style={{
          position: "absolute", top: "-15%", left: "-10%",
          width: "55vw", height: "55vw",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(0,113,227,0.10) 0%, transparent 70%)",
          filter: "blur(40px)",
        }} />
        <div style={{
          position: "absolute", bottom: "-10%", right: "-8%",
          width: "45vw", height: "45vw",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(33,139,77,0.07) 0%, transparent 70%)",
          filter: "blur(40px)",
        }} />
        <div style={{
          position: "absolute", top: "40%", right: "10%",
          width: "25vw", height: "25vw",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(0,113,227,0.06) 0%, transparent 70%)",
          filter: "blur(30px)",
        }} />
      </div>

      {/* ── Main layout ───────────────────────────────────────────────────── */}
      <div className="relative z-10 w-full max-w-5xl mx-auto px-4 flex items-stretch gap-6 min-h-[580px]">

        {/* ── Left: Brand + Features (glass card) ──────────────────────────── */}
        <div
          className="hidden lg:flex flex-col justify-between w-[340px] shrink-0 p-8"
          style={{
            background: "rgba(224,229,236,0.45)",
            border: "1px solid rgba(255,255,255,0.65)",
            borderRadius: "28px",
            backdropFilter: "blur(32px) saturate(180%)",
            WebkitBackdropFilter: "blur(32px) saturate(180%)",
            boxShadow: "12px 12px 28px rgba(163,177,198,0.55), -6px -6px 16px rgba(255,255,255,0.75), inset 0 1px 0 rgba(255,255,255,0.8)",
          }}
        >
          {/* Logo */}
          <div>
            <div className="flex items-center gap-3 mb-10">
              <div style={{
                width: 44, height: 44,
                borderRadius: 14,
                background: "hsl(215 24% 90%)",
                display: "flex", alignItems: "center", justifyContent: "center",
                boxShadow: "6px 6px 12px rgba(163,177,198,0.6), -4px -4px 10px rgba(255,255,255,0.8)",
              }}>
                <TrendingUp className="w-5 h-5" style={{ color: "hsl(211 100% 44%)" }} strokeWidth={2.5} />
              </div>
              <div>
                <div className="font-bold text-lg tracking-tight" style={{ color: "hsl(0 0% 8%)", letterSpacing: "-0.03em" }}>
                  Options<span style={{ color: "hsl(211 100% 44%)" }}>AI</span>
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(0 0% 55%)" }}>
                  Intelligence Platform
                </div>
              </div>
            </div>

            {/* Feature cards */}
            <div className="space-y-3">
              {FEATURES.map(({ icon: Icon, label, desc }, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 p-3 rounded-2xl"
                  style={{
                    background: "rgba(224,229,236,0.6)",
                    border: "1px solid rgba(255,255,255,0.55)",
                    boxShadow: "4px 4px 8px rgba(163,177,198,0.35), -3px -3px 6px rgba(255,255,255,0.65)",
                  }}
                >
                  <div style={{
                    width: 32, height: 32, borderRadius: 10,
                    background: "hsl(215 24% 90%)",
                    display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                    boxShadow: "3px 3px 6px rgba(163,177,198,0.5), -2px -2px 5px rgba(255,255,255,0.7)",
                  }}>
                    <Icon className="w-3.5 h-3.5" style={{ color: "hsl(211 100% 44%)" }} strokeWidth={2.5} />
                  </div>
                  <div>
                    <div className="text-[12px] font-bold" style={{ color: "hsl(0 0% 12%)", letterSpacing: "-0.01em" }}>{label}</div>
                    <div className="text-[11px] font-medium leading-snug mt-0.5" style={{ color: "hsl(0 0% 48%)" }}>{desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Bottom badge */}
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-xl mt-6"
            style={{
              background: "rgba(224,229,236,0.5)",
              border: "1px solid rgba(255,255,255,0.5)",
              boxShadow: "inset 2px 2px 5px rgba(163,177,198,0.4), inset -2px -2px 5px rgba(255,255,255,0.6)",
            }}
          >
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "hsl(140 60% 45%)", boxShadow: "0 0 6px rgba(33,139,77,0.6)" }} />
            <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(0 0% 50%)" }}>
              Paper Trading · No Real Money
            </span>
          </div>
        </div>

        {/* ── Right: Auth form (glass card) ─────────────────────────────────── */}
        <div
          className="flex-1 flex flex-col justify-center p-8 md:p-10"
          style={{
            background: "rgba(230,234,240,0.55)",
            border: "1px solid rgba(255,255,255,0.75)",
            borderRadius: "28px",
            backdropFilter: "blur(48px) saturate(200%)",
            WebkitBackdropFilter: "blur(48px) saturate(200%)",
            boxShadow: "16px 16px 32px rgba(163,177,198,0.5), -8px -8px 20px rgba(255,255,255,0.8), inset 0 1px 0 rgba(255,255,255,0.9)",
          }}
        >
          {/* Mobile logo */}
          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <div style={{
              width: 40, height: 40, borderRadius: 12,
              background: "hsl(215 24% 90%)",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "5px 5px 10px rgba(163,177,198,0.55), -3px -3px 8px rgba(255,255,255,0.75)",
            }}>
              <TrendingUp className="w-5 h-5" style={{ color: "hsl(211 100% 44%)" }} strokeWidth={2.5} />
            </div>
            <span className="font-bold text-lg" style={{ color: "hsl(0 0% 8%)", letterSpacing: "-0.03em" }}>
              Options<span style={{ color: "hsl(211 100% 44%)" }}>AI</span>
            </span>
          </div>

          {/* Mode toggle pills */}
          <div
            className="flex p-1 rounded-2xl mb-8 w-fit"
            style={{
              background: "hsl(215 24% 90%)",
              boxShadow: "inset 4px 4px 8px rgba(163,177,198,0.5), inset -3px -3px 7px rgba(255,255,255,0.6)",
            }}
          >
            {(["login", "register"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className="px-5 py-2 text-[13px] font-semibold rounded-xl transition-all duration-200"
                style={mode === m ? {
                  background: "rgba(230,234,240,0.9)",
                  color: "hsl(211 100% 44%)",
                  boxShadow: "4px 4px 8px rgba(163,177,198,0.5), -3px -3px 7px rgba(255,255,255,0.7)",
                } : {
                  background: "transparent",
                  color: "hsl(0 0% 55%)",
                }}
              >
                {m === "login" ? "Sign In" : "Create Account"}
              </button>
            ))}
          </div>

          {/* Heading */}
          <div className="mb-7">
            <h1
              className="font-bold mb-1"
              style={{ fontSize: "1.75rem", letterSpacing: "-0.035em", color: "hsl(0 0% 8%)", lineHeight: 1.15 }}
            >
              {mode === "login" ? "Welcome back" : "Get started free"}
            </h1>
            <p style={{ fontSize: "0.9rem", color: "hsl(0 0% 48%)", fontWeight: 450 }}>
              {mode === "login"
                ? "Sign in to your trading intelligence dashboard"
                : "Create your account — no credit card required"}
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Username (register only) */}
            {mode === "register" && (
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: "hsl(0 0% 40%)" }}>
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="yourhandle"
                  autoComplete="username"
                  required
                  onFocus={() => setFocusedField("username")}
                  onBlur={() => setFocusedField(null)}
                  style={inputStyle("username")}
                />
              </div>
            )}

            {/* Email */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: "hsl(0 0% 40%)" }}>
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
                onFocus={() => setFocusedField("email")}
                onBlur={() => setFocusedField(null)}
                style={inputStyle("email")}
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-widest mb-2" style={{ color: "hsl(0 0% 40%)" }}>
                Password
              </label>
              <div className="relative">
                <input
                  type={showPwd ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  style={{ ...inputStyle("password"), paddingRight: "48px" }}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center rounded-xl transition-all"
                  style={{
                    color: "hsl(0 0% 55%)",
                    background: "transparent",
                  }}
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Submit button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2.5 font-bold transition-all duration-150 active:scale-[0.98]"
                style={{
                  height: "52px",
                  borderRadius: "16px",
                  fontSize: "0.9375rem",
                  letterSpacing: "-0.01em",
                  border: "none",
                  cursor: loading ? "not-allowed" : "pointer",
                  opacity: loading ? 0.7 : 1,
                  background: loading
                    ? "hsl(215 24% 90%)"
                    : "hsl(215 24% 90%)",
                  color: "hsl(211 100% 44%)",
                  boxShadow: loading
                    ? "inset 4px 4px 8px rgba(163,177,198,0.5), inset -3px -3px 7px rgba(255,255,255,0.6)"
                    : "8px 8px 16px rgba(163,177,198,0.6), -5px -5px 12px rgba(255,255,255,0.75), 0 0 0 1px rgba(255,255,255,0.3)",
                }}
                onMouseDown={(e) => {
                  if (!loading) (e.currentTarget as HTMLButtonElement).style.boxShadow = "inset 4px 4px 8px rgba(163,177,198,0.55), inset -3px -3px 7px rgba(255,255,255,0.65)";
                }}
                onMouseUp={(e) => {
                  if (!loading) (e.currentTarget as HTMLButtonElement).style.boxShadow = "8px 8px 16px rgba(163,177,198,0.6), -5px -5px 12px rgba(255,255,255,0.75), 0 0 0 1px rgba(255,255,255,0.3)";
                }}
              >
                {loading
                  ? <RefreshCw className="w-4 h-4 animate-spin" />
                  : <>
                      <span>{mode === "login" ? "Sign In" : "Create Account"}</span>
                      <ArrowRight className="w-4 h-4" strokeWidth={2.5} />
                    </>
                }
              </button>
            </div>
          </form>

          {/* Divider + toggle */}
          <div className="flex items-center gap-3 my-5">
            <div className="flex-1 h-px" style={{ background: "rgba(163,177,198,0.4)" }} />
            <span className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: "hsl(0 0% 60%)" }}>or</span>
            <div className="flex-1 h-px" style={{ background: "rgba(163,177,198,0.4)" }} />
          </div>

          <p className="text-center text-[13px] font-medium" style={{ color: "hsl(0 0% 50%)" }}>
            {mode === "login" ? (
              <>
                No account yet?{" "}
                <button
                  type="button"
                  onClick={() => setMode("register")}
                  className="font-bold transition-colors hover:underline"
                  style={{ color: "hsl(211 100% 44%)" }}
                >
                  Create one free
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => setMode("login")}
                  className="font-bold transition-colors hover:underline"
                  style={{ color: "hsl(211 100% 44%)" }}
                >
                  Sign in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
