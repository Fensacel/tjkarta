import type { Config } from "tailwindcss";

/**
 * Design tokens follow the "Command" specification: Inter typography, JetBrains
 * Mono for telemetry figures, a squared 4-12px radius scale and one shared red.
 * Colours are driven by CSS variables in `app/globals.css` so every surface
 * reacts to the light/dark switch without per-component overrides.
 */
const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      screens: { "2xl": "1600px" },
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        surface: "hsl(var(--surface))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        /* Operational semantics: one colour per fleet/network condition. */
        status: {
          active: { DEFAULT: "#22C55E", foreground: "#0B1F11" },
          warning: { DEFAULT: "#F59E0B", foreground: "#1F1402" },
          critical: { DEFAULT: "#EF4444", foreground: "#1C1C1C" },
          info: { DEFAULT: "#3B82F6", foreground: "#1E1E1E" },
          neutral: { DEFAULT: "#8B929E", foreground: "#101114" },
        },
        tj: {
          red: "#D71920",
          "red-deep": "#A91219",
          "red-soft": "#F5D7D8",
        },
      },
      borderRadius: {
        sm: "4px",
        DEFAULT: "6px",
        md: "8px",
        lg: "8px",
        xl: "10px",
        "2xl": "12px",
      },
      fontSize: {
        "headline-lg": ["26px", { lineHeight: "32px", letterSpacing: "-0.5px", fontWeight: "600" }],
        "headline-lg-mobile": [
          "22px",
          { lineHeight: "28px", letterSpacing: "-0.3px", fontWeight: "600" },
        ],
        "title-lg": ["16px", { lineHeight: "24px", letterSpacing: "-0.2px", fontWeight: "600" }],
        "title-md": ["14px", { lineHeight: "20px", letterSpacing: "-0.1px", fontWeight: "600" }],
        "body-md": ["13px", { lineHeight: "20px", letterSpacing: "0px", fontWeight: "400" }],
        "label-lg": ["13px", { lineHeight: "18px", letterSpacing: "0px", fontWeight: "500" }],
        "label-md": ["12px", { lineHeight: "16px", letterSpacing: "0.1px", fontWeight: "500" }],
        "label-sm": ["11px", { lineHeight: "16px", letterSpacing: "0.2px", fontWeight: "500" }],
        "mono-md": ["12px", { lineHeight: "18px", letterSpacing: "0px", fontWeight: "500" }],
        "mono-sm": ["11px", { lineHeight: "16px", letterSpacing: "0px", fontWeight: "500" }],
      },
      boxShadow: {
        card: "0 1px 2px 0 rgb(16 24 40 / 0.04), 0 1px 3px 0 rgb(16 24 40 / 0.05)",
        "card-hover":
          "0 4px 12px -2px rgb(16 24 40 / 0.10), 0 2px 6px -2px rgb(16 24 40 / 0.06)",
        panel: "0 12px 32px -12px rgb(16 24 40 / 0.22)",
        /* Floating map/popover chrome from the specification. */
        overlay: "0 8px 24px -10px rgb(16 24 40 / 0.35)",
      },
      transitionDuration: {
        "state-change": "150ms",
        "surface-enter": "220ms",
        "surface-exit": "150ms",
      },
      transitionTimingFunction: {
        "state-change": "ease-out",
        "surface-enter": "cubic-bezier(0.2, 0, 0, 1)",
        "surface-exit": "cubic-bezier(0.3, 0, 1, 1)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(4px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "sheet-in": {
          from: { transform: "translateY(100%)" },
          to: { transform: "translateY(0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
        "sheet-in": "sheet-in 0.32s cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
