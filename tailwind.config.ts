import type { Config } from "tailwindcss";

// Maps Tailwind utilities onto the design tokens in src/styles/tokens.css.
// Never add raw colors here; add a token in tokens.css first (CLAUDE.md §3).
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "var(--color-bg)",
        fg: "var(--color-fg)",
        muted: "var(--color-muted)",
        surface: "var(--color-surface)",
        border: "var(--color-border)",
        accent: "var(--color-accent)",
        danger: "var(--color-danger)",
      },
      fontFamily: {
        serif: ["var(--font-serif)"],
        ethiopic: ["var(--font-ethiopic)"],
      },
    },
  },
};

export default config;
