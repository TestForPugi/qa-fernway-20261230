import type { Config } from "tailwindcss"
import animate from "tailwindcss-animate"

// The design-system tokens (src/design/tokens.css, DESIGN-CONTRACT.md) under their own names, so nothing the
// starter's shadcn classes or Tailwind's defaults mean changes: bg-brand-primary, text-brand-on-primary,
// hover:bg-brand-primary-hover, border-brand-border, rounded-ds-md, p-ds-4, shadow-ds-2, text-ds-lg, duration-ds-base.
const roles = ["primary", "accent", "ink", "paper", "surface", "muted", "border", "border-strong", "success", "warn", "error"]
const brandColors: Record<string, string> = {}
for (const r of roles) {
  brandColors[r] = `var(--brand-${r})`
  brandColors[`on-${r}`] = `var(--brand-on-${r})`
  brandColors[`${r}-hover`] = `var(--brand-${r}-hover)`
}
for (const r of ["primary", "accent", "success", "warn", "error"]) brandColors[`${r}-text`] = `var(--brand-${r}-text)`
const dsSpace = Object.fromEntries([1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24].map((n) => [`ds-${n}`, `var(--space-${n})`]))
const dsText = Object.fromEntries(["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl", "5xl", "6xl"].map((n) => [`ds-${n}`, `var(--text-${n})`]))

const config: Config = {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      fontFamily: {
        display: ["var(--font-display)"],
        sans: ["var(--font-body)"],
        mono: ["var(--font-mono)"],
      },
      colors: {
        brand: brandColors,
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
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
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
        "ds-xs": "var(--radius-xs)",
        "ds-sm": "var(--radius-sm)",
        "ds-md": "var(--radius-md)",
        "ds-lg": "var(--radius-lg)",
        "ds-xl": "var(--radius-xl)",
        "ds-pill": "var(--radius-pill)",
      },
      spacing: dsSpace,
      fontSize: dsText,
      boxShadow: { "ds-1": "var(--shadow-1)", "ds-2": "var(--shadow-2)", "ds-3": "var(--shadow-3)" },
      transitionDuration: { "ds-fast": "var(--motion-fast)", "ds-base": "var(--motion-base)", "ds-slow": "var(--motion-slow)" },
      transitionTimingFunction: { ds: "var(--motion-ease)", "ds-in-out": "var(--motion-ease-in-out)" },
    },
  },
  plugins: [animate],
}

export default config
