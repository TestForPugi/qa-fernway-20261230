import { describe, expect, it } from "vitest"
import { detectFormat, frontMatter, toBrandOverride } from "./adapter"

describe("format adapter", () => {
  it("passes the contract / catalogue Remix brand / logo-site demo brand through", () => {
    const demo = { name: "Rye & Crumb", logo: { src: "https://cdn.example/l.svg", alt: "Rye & Crumb" }, palette: { primary: "#9a3412", ink: "#1c1917", paper: "#fbfaf7" }, fonts: { display: "Fraunces", body: "Inter", href: "https://fonts.googleapis.com/css2?family=Fraunces" } }
    expect(detectFormat(demo)).toBe("contract")
    expect(toBrandOverride(demo)).toEqual(demo)
  })
  it("maps a logo maker handoff (tokens primary/secondary/surface/text, fonts heading/body)", () => {
    const h = { v: 1, business: { name: "Rye & Crumb" }, tokens: { primary: "#9A3412", secondary: "#FDE68A", surface: "#FFFBF5", text: "#1C1917" }, fonts: { heading: "Fraunces", body: "Inter", headingWeight: 600 }, logo: { svg: { light: '<svg xmlns="http://www.w3.org/2000/svg"/>', dark: "<svg/>" }, onSurface: "light" } }
    const o = toBrandOverride(h)!
    expect(o.name).toBe("Rye & Crumb")
    expect(o.palette).toEqual({ primary: "#9A3412", ink: "#1C1917", paper: "#FFFBF5" }) // pale secondary is not an accent
    expect(o.fonts).toEqual({ display: "Fraunces", body: "Inter" })
    expect(o.logo?.src).toMatch(/^data:image\/svg\+xml;base64,/)
  })
  it("keeps a strong secondary as the accent", () => {
    expect(toBrandOverride({ primary: "#1e3a8a", secondary: "#e11d48", surface: "#f8fafc", text: "#0f172a" })?.palette?.accent).toBe("#e11d48")
  })
  it("maps DESIGN.md front matter (design skills)", () => {
    const md = `---\nname: Friendly\ncolors:\n  primary: "#F2D9DC"\n  secondary: "#16A34A"\n  warning: "#D97706"\n  danger: "#DC2626"\n  surface: "#FFFFFF"\n  text: "#111827"\ntypography:\n  h1:\n    fontFamily: "Noto Serif Display"\n  body-md:\n    fontFamily: "Inter"\n  label-caps:\n    fontFamily: "Space Mono"\n  sourceScale: "14/16/18/24/32/40"\nrounded:\n  sm: 4px\n  md: 8px\nspacing:\n  sm: 4px\n---\n## Overview\n`
    expect(frontMatter(md)?.colors).toMatchObject({ primary: "#F2D9DC" })
    const o = toBrandOverride(md)!
    expect(o.palette).toMatchObject({ primary: "#F2D9DC", accent: "#16A34A", ink: "#111827", paper: "#FFFFFF", warn: "#D97706", error: "#DC2626" })
    expect(o.fonts).toEqual({ display: "Noto Serif Display", body: "Inter", mono: "Space Mono" })
    expect(o.system?.radius).toBe(8)
    expect(o.system?.space).toBe(4)
    expect(o.system?.type?.base).toBe(16)
  })
  it("maps Open Design prose DESIGN.md lines", () => {
    const md = "# Design System Inspired by X\n## 2. Color\n- **Primary:** `#0070cc` — CTAs\n- **Background:** `#000000`\n- **Text:** `#ffffff`\n## 3. Typography\n- **Families:** primary=Inter, display=Playfair Display, mono=JetBrains Mono\n"
    const o = toBrandOverride(md)!
    expect(o.palette).toEqual({ primary: "#0070cc", ink: "#ffffff", paper: "#000000" })
    expect(o.fonts).toEqual({ display: "Playfair Display", body: "Inter", mono: "JetBrains Mono" })
  })
  it("maps an Open Design tokens.css and design-tokens.json", () => {
    const css = ":root { --bg: #000000; /* black */ --surface: #ffffff; --fg: #ffffff; --muted: #cccccc; --border: #333333; --accent: #0070cc; --accent-hover: #1eaedb; --accent-on: #ffffff; --danger: #c81b3a; --font-display: 'SST', Inter, sans-serif; --radius-md: 12px; --space-1: 4px; }"
    const o = toBrandOverride(css)!
    expect(o.palette).toMatchObject({ primary: "#0070cc", ink: "#ffffff", paper: "#000000", surface: "#ffffff", onPrimary: "#ffffff", primaryHover: "#1eaedb", error: "#c81b3a" })
    expect(o.fonts?.display).toBe("SST")
    expect(o.system).toEqual({ radius: 12, space: 4 })
    const json = { schemaVersion: 1, format: "od-design-tokens/v1", tokens: [{ name: "--accent", value: "#ff5701" }, { name: "bg", value: "#ffffff" }, { name: "--fg", value: "#111827" }] }
    expect(toBrandOverride(json)?.palette).toEqual({ primary: "#ff5701", ink: "#111827", paper: "#ffffff" })
  })
  it("maps the console Theme, ProjectBrand and W3C tokens", () => {
    const theme = { metadata: { id: "x" }, colors: { primary: { base: "#3b82f6", foreground: "#ffffff" }, surface: { background: "#ffffff", foreground: "#0f172a", mutedForeground: "#64748b", elevated: "#f8fafc" }, interactive: { border: "#e2e8f0" }, status: { error: "#dc2626" } }, config: { fonts: { sans: "Inter, sans-serif", heading: "Fraunces", mono: "JetBrains Mono" } } }
    expect(toBrandOverride(theme)).toMatchObject({ palette: { primary: "#3b82f6", onPrimary: "#ffffff", ink: "#0f172a", paper: "#ffffff", surface: "#f8fafc", error: "#dc2626" }, fonts: { display: "Fraunces", body: "Inter", mono: "JetBrains Mono" } })
    const pb = { name: "Acme", colours: [{ role: "primary", hex: "#92561E", from: "logo" }, { role: "background", hex: "#ffffff", from: "site" }, { role: "text", hex: "#111111", from: "site" }], fonts: { heading: "Lora" } }
    expect(toBrandOverride(pb)).toEqual({ name: "Acme", palette: { primary: "#92561E", ink: "#111111", paper: "#ffffff" }, fonts: { display: "Lora" } })
    expect(toBrandOverride({ color: { primary: { $value: "#112233" }, background: { $value: "#ffffff" } } })?.palette).toEqual({ primary: "#112233", paper: "#ffffff" })
  })
  it("sanitises whatever the source says", () => {
    expect(toBrandOverride({ name: "x", palette: { primary: "red" }, logo: { src: "javascript:alert(1)" } })).toEqual({ name: "x" })
    expect(toBrandOverride("not a design")).toBeNull()
    expect(toBrandOverride(42)).toBeNull()
  })
})
