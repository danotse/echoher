import type { Config } from "tailwindcss";

// Maps Tailwind utilities onto the design tokens in src/styles/tokens.css.
// Never add raw colors here; add a token in tokens.css first (CLAUDE.md §3).
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--color-bg)",
        hero: "var(--color-hero)",
        surface: "var(--color-surface)",
        sunken: "var(--color-sunken)",
        fg: "var(--color-fg)",
        muted: "var(--color-muted)",
        "muted-strong": "var(--color-muted-strong)",
        line: "var(--color-line)",
        border: "var(--color-border)",
        "border-soft": "var(--color-border-soft)",
        accent: "var(--color-accent)",
        "accent-ink": "var(--color-accent-ink)",
        "accent-eyebrow": "var(--color-accent-eyebrow)",
        "accent-soft": "var(--color-accent-soft)",
        "ring-1": "var(--color-ring-1)",
        "ring-2": "var(--color-ring-2)",
        "ring-3": "var(--color-ring-3)",
        purple: "var(--color-purple)",
        "purple-soft": "var(--color-purple-soft)",
        green: "var(--color-green)",
        "green-dot": "var(--color-green-dot)",
        "green-soft": "var(--color-green-soft)",
        slate: "var(--color-slate)",
        "slate-soft": "var(--color-slate-soft)",
        honey: "var(--color-honey)",
        "honey-ink": "var(--color-honey-ink)",
        "on-accent": "var(--color-on-accent)",
        "line-strong": "var(--color-line-strong)",
        "ink-card": "var(--color-ink-card)",
        "on-ink-muted": "var(--color-on-ink-muted)",
        "on-ink-eyebrow": "var(--color-on-ink-eyebrow)",
      },
      borderRadius: {
        card: "var(--radius-card)",
        tile: "var(--radius-tile)",
      },
      boxShadow: {
        orb: "var(--shadow-orb)",
        nav: "var(--shadow-nav)",
      },
      fontFamily: {
        serif: ["var(--font-serif)"],
        ethiopic: ["var(--font-ethiopic)"],
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
      backgroundImage: {
        "accent-gradient": "linear-gradient(180deg, var(--color-accent-from), var(--color-accent-to))",
        "danger-gradient":
          "linear-gradient(135deg, var(--color-danger-from), var(--color-danger-via) 45%, var(--color-danger-to))",
        "orb-gradient": "radial-gradient(circle at 40% 35%, var(--color-orb-from), var(--color-orb-to))",
      },
    },
  },
};

export default config;
