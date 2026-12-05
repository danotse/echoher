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
      },
      borderRadius: {
        card: "var(--radius-card)",
        tile: "var(--radius-tile)",
      },
      fontFamily: {
        serif: ["var(--font-serif)"],
        ethiopic: ["var(--font-ethiopic)"],
        sans: ["var(--font-sans)"],
        mono: ["var(--font-mono)"],
      },
      backgroundImage: {
        "accent-gradient": "linear-gradient(180deg, var(--color-accent-from), var(--color-accent-to))",
      },
    },
  },
};

export default config;
