import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background:  "hsl(var(--bg))",
        foreground:  "hsl(var(--foreground))",
        border:      "rgba(0, 0, 0, 0.08)",
        input:       "hsl(var(--input))",
        ring:        "hsl(var(--accent))",
        card: {
          DEFAULT:    "hsl(var(--surface-1))",
          foreground: "hsl(var(--foreground))",
        },
        popover: {
          DEFAULT:    "hsl(var(--surface-2))",
          foreground: "hsl(var(--foreground))",
        },
        primary: {
          DEFAULT:    "hsl(var(--accent))",
          foreground: "hsl(0 0% 100%)",
        },
        secondary: {
          DEFAULT:    "hsl(var(--surface-2))",
          foreground: "hsl(var(--foreground))",
        },
        muted: {
          DEFAULT:    "hsl(var(--surface-2))",
          foreground: "hsl(var(--foreground-2))",
        },
        accent: {
          DEFAULT:    "hsl(var(--accent))",
          foreground: "hsl(0 0% 100%)",
          electric:   "hsl(var(--accent))",  // legacy compat alias
        },
        destructive: {
          DEFAULT:    "hsl(var(--bear))",
          foreground: "hsl(0 0% 100%)",
        },
        surface: {
          1: "hsl(var(--surface-1))",
          2: "hsl(var(--surface-2))",
          3: "hsl(var(--surface-3))",
          4: "hsl(var(--surface-4))",
        },
        // Market semantics
        bull:    "hsl(var(--bull))",
        bear:    "hsl(var(--bear))",
        neutral: "hsl(var(--amber))",
      },
      fontFamily: {
        sans: ["Inter", "var(--font-inter)", "-apple-system", "BlinkMacSystemFont", "SF Pro Text", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "JetBrains Mono", "SF Mono", "Fira Code", "monospace"],
      },
      fontSize: {
        "2xs": ["0.625rem", { lineHeight: "0.875rem" }],
      },
      borderRadius: {
        DEFAULT: "12px",
        sm:  "8px",
        md:  "12px",
        lg:  "16px",
        xl:  "20px",
        "2xl": "24px",
        full: "9999px",
      },
      boxShadow: {
        // Neumorphism Shadows
        "neu-flat": "9px 9px 16px rgba(163, 177, 198, 0.6), -9px -9px 16px rgba(255, 255, 255, 0.7)",
        "neu-pressed": "inset 6px 6px 10px rgba(163, 177, 198, 0.6), inset -6px -6px 10px rgba(255, 255, 255, 0.7)",
        "neu-sm": "4px 4px 8px rgba(163, 177, 198, 0.5), -4px -4px 8px rgba(255, 255, 255, 0.6)",
        // Glassmorphism Shadows
        "glass": "0 8px 32px 0 rgba(31, 38, 135, 0.07)",
        // General
        "xs":     "0 1px 2px rgba(0,0,0,0.06)",
        "sm":     "0 2px 8px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.05)",
        "md":     "0 4px 16px rgba(0,0,0,0.09), 0 2px 4px rgba(0,0,0,0.05)",
        "lg":     "0 8px 32px rgba(0,0,0,0.12), 0 4px 8px rgba(0,0,0,0.06)",
        "xl":     "0 16px 48px rgba(0,0,0,0.14), 0 8px 16px rgba(0,0,0,0.07)",
        "accent": "0 0 24px rgba(0,113,227,0.18), 0 0 8px rgba(0,113,227,0.10)",
        "none":   "none",
      },
      backdropBlur: {
        xs:  "4px",
        sm:  "8px",
        md:  "16px",
        lg:  "24px",
        xl:  "40px",
      },
      animation: {
        "fade-in":      "fadeIn 0.2s ease forwards",
        "slide-up":     "slideUp 0.25s cubic-bezier(0.25,0.1,0.25,1) forwards",
        "reveal-up":    "revealUp 0.4s cubic-bezier(0.25,0.1,0.25,1) forwards",
        "spring-in":    "springIn 0.45s cubic-bezier(0.34,1.56,0.64,1) forwards",
        "pulse-slow":   "pulse-slow 3s cubic-bezier(0.4,0,0.6,1) infinite",
        "live-dot":     "live-dot 2s ease-in-out infinite",
        "glow-pulse":   "glowPulse 2.5s ease-in-out infinite",
        spin:           "spin 1s linear infinite",
        ticker:         "ticker 40s linear infinite",
      },
      keyframes: {
        fadeIn:    { from: { opacity: "0" }, to: { opacity: "1" } },
        slideUp:   { from: { opacity: "0", transform: "translateY(10px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        revealUp:  { from: { opacity: "0", transform: "translateY(16px)", filter: "blur(4px)" }, to: { opacity: "1", transform: "translateY(0)", filter: "blur(0)" } },
        springIn:  {
          "0%":   { opacity: "0",  transform: "scale(0.94) translateY(8px)" },
          "60%":  { opacity: "1",  transform: "scale(1.01)" },
          "100%": { opacity: "1",  transform: "scale(1) translateY(0)" },
        },
        "pulse-slow": { "0%, 100%": { opacity: "1" }, "50%": { opacity: "0.4" } },
        "live-dot":   { "0%, 100%": { opacity: "1", transform: "scale(1)" }, "50%": { opacity: "0.3", transform: "scale(0.65)" } },
        "glowPulse":  {
          "0%, 100%": { boxShadow: "0 0 10px rgba(0,113,227,0.15)" },
          "50%":       { boxShadow: "0 0 24px rgba(0,113,227,0.33)" },
        },
        ticker: { from: { transform: "translateX(0)" }, to: { transform: "translateX(-50%)" } },
        spin:   { from: { transform: "rotate(0deg)" }, to: { transform: "rotate(360deg)" } },
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
