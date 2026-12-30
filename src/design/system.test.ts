import { describe, expect, it } from "vitest"
import { contrast, ensureContrast, mix } from "./color"
import { cleanSystem, contrastFailures, deriveSystem, shadcnVars, systemVars, SYSTEM_KEYS } from "./system"
import { brandVars, cleanOverride, designBrand, mergeBrand, stackOverrides, type Brand } from "@/lib/brand"

const light: Brand = {
  name: "Paperkite",
  logo: null,
  palette: { primary: "#3337D6", accent: "#FF8FC1", ink: "#1E1D1B", paper: "#FFFFFF", onPrimary: "#FFFFFF", wash: "#F6F5F3" },
}
const dark: Brand = {
  name: "Oakcrust",
  logo: null,
  palette: { primary: "#E8872F", accent: "#F5C46B", ink: "#F1E8D8", paper: "#15100C", onPrimary: "#15100C", alert: "#FF9B85", crust: "#6E3818" },
}

describe("colour maths", () => {
  it("measures WCAG contrast", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5)
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 1)
  })
  it("mixes in oklab like color-mix", () => {
    expect(mix("#ffffff", "#000000", 1)).toBe("#ffffff")
    expect(mix("#ffffff", "#000000", 0)).toBe("#000000")
  })
  it("nudges a colour until it reads, keeping it when it already does", () => {
    expect(ensureContrast("#1e1d1b", "#ffffff", 4.5)).toBe("#1e1d1b")
    const pink = ensureContrast("#ff8fc1", "#ffffff", 4.5)
    expect(contrast(pink, "#ffffff")).toBeGreaterThanOrEqual(4.5)
    const onDark = ensureContrast("#3337d6", "#0d0b08", 4.5)
    expect(contrast(onDark, "#0d0b08")).toBeGreaterThanOrEqual(4.5)
  })
})

describe("deriveSystem", () => {
  it("fills every role and keeps the contract for the template's own palette", () => {
    for (const b of [light, dark]) {
      const { palette } = deriveSystem(b.palette)
      for (const k of SYSTEM_KEYS) expect(palette[k], k).toMatch(/^#[0-9a-f]{6}$/i)
      expect(contrastFailures(palette)).toEqual([])
    }
  })
  it("keeps the template's own keys when nothing changed", () => {
    const { palette, computed } = deriveSystem(dark.palette)
    expect(palette.onPrimary).toBe("#15100C")
    expect(palette.error).toBe("#FF9B85") // alert is the error role
    expect(computed.has("onPrimary")).toBe(false)
  })
  it("recomputes what a partial override changes (palette + fonts from a logo)", () => {
    const o = cleanOverride({ palette: { primary: "#f6e05e", ink: "#222222", paper: "#fffdf7" }, fonts: { display: "Fredoka" } })!
    const changed = new Set(Object.keys(o.palette!))
    const merged = mergeBrand(dark, o)
    const { palette, computed } = deriveSystem(merged.palette, changed)
    // Yellow primary on a light page: onPrimary flips from the template's paper to a dark ink.
    expect(computed.has("onPrimary")).toBe(true)
    expect(contrast(palette.onPrimary!, palette.primary!)).toBeGreaterThanOrEqual(4.5)
    // The accent the logo did not send stays the template's own, its on-colour and text form follow the new page.
    expect(palette.accent).toBe("#F5C46B")
    expect(contrast(palette.accentText!, palette.paper!)).toBeGreaterThanOrEqual(4.5)
    expect(contrastFailures(palette)).toEqual([])
  })
  it("pushes a low-contrast ink to 7:1 on its paper", () => {
    const { palette } = deriveSystem({ primary: "#555555", accent: "#888888", ink: "#9a9a9a", paper: "#ffffff" }, new Set(["ink", "paper"]))
    expect(contrast(palette.ink!, "#ffffff")).toBeGreaterThanOrEqual(7)
    expect(contrastFailures(palette)).toEqual([])
  })
  it("keeps the contract for awkward palettes (mid-grey paper, neon primary, same ink and paper)", () => {
    const cases = [
      { primary: "#00ff88", accent: "#ff00ff", ink: "#777777", paper: "#808080" },
      { primary: "#ffffff", accent: "#000000", ink: "#ffffff", paper: "#ffffff" },
      { primary: "#ff3b30", accent: "#ffd60a", ink: "#101010", paper: "#0a0a0a" },
    ]
    for (const p of cases) {
      const { palette } = deriveSystem(p, new Set(Object.keys(p)))
      expect(contrastFailures(palette), JSON.stringify(p)).toEqual([])
    }
  })
  it("maps to the starter's shadcn tokens as bare HSL", () => {
    const v = shadcnVars(deriveSystem(light.palette).palette)
    expect(v["--background"]).toBe("0.0 0.0% 100.0%")
    for (const val of Object.values(v)) expect(val).toMatch(/^[\d.]+ [\d.]+% [\d.]+%$/)
  })
})

describe("brand slot integration", () => {
  const fb = { display: "serif", body: "sans-serif" }
  it("writes only what brandVars wrote without an override (the template's look stays)", () => {
    const d = designBrand(light, null, fb)
    expect(d.brand).toEqual(light)
    expect(d.vars).toEqual(brandVars(light, fb))
  })
  it("brings the template's own keys in line and writes derived roles with an override", () => {
    const { brand: b, vars: v } = designBrand(light, cleanOverride({ palette: { primary: "#f6e05e" } }), fb)
    expect(b.palette.onPrimary).not.toBe("#FFFFFF")
    expect(v["--brand-on-primary"]).toBe(b.palette.onPrimary)
    expect(v["--brand-primary-hover"]).toMatch(/^#/)
    expect(v["--primary-foreground"]).toMatch(/%$/)
    expect(v["--brand-wash"]).toBe("#F6F5F3")
  })
  it("carries the template's extras and old status names across a dark-to-light flip", () => {
    const { brand: b } = designBrand(dark, cleanOverride({ palette: { primary: "#FF4F9A", ink: "#1B1B3A", paper: "#FFF8E7" } }), fb)
    // The dark crust band becomes a light band ink still reads on; the pale alert becomes a readable error text.
    expect(contrast(b.palette.ink, b.palette.crust!)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(b.palette.alert!, b.palette.paper)).toBeGreaterThanOrEqual(4.5)
  })
  it("derives for colours edited in site.config but not in the stylesheet (a Remix folded into the config)", () => {
    const edited = { ...light, palette: { ...light.palette, primary: "#f6e05e" } }
    const { brand } = designBrand(edited, null, fb, { keys: ["primary"], from: { primary: "#3337D6" } })
    expect(contrast(brand.palette.onPrimary!, "#f6e05e")).toBeGreaterThanOrEqual(4.5)
  })
  it("stacks a later message over the load-time override, always from the template's own", () => {
    const a = cleanOverride({ palette: { paper: "#ffffff", ink: "#111111" } })
    const s = stackOverrides(a, cleanOverride({ palette: { primary: "#0a7" }, system: { radius: 4 } }))
    expect(s?.palette).toEqual({ paper: "#ffffff", ink: "#111111", primary: "#0a7" })
    const { vars } = designBrand(dark, s, fb)
    expect(vars["--radius-md"]).toBe("4px")
  })
  it("keeps only safe system values and maps them to scales", () => {
    const s = cleanSystem({ radius: 999, space: "4", type: { base: 18, ratio: 9 }, elevation: "huge", motion: { fx: 0.5, easing: "x;}", personality: "bold" } })
    expect(s).toEqual({ radius: 40, type: { base: 18, ratio: 1.5 }, motion: { fx: 0.5, personality: "bold" } })
    const v = systemVars(s)
    expect(v["--radius-md"]).toBe("40px")
    expect(v["--text-base"]).toBe("18px")
    expect(v["--motion-distance"]).toBe("20px")
    expect(v["--fx-intensity"]).toBe("0.5")
    expect(systemVars(null)).toEqual({})
  })
  it("cleanOverride carries mono fonts and the system block", () => {
    const o = cleanOverride({ fonts: { mono: "JetBrains Mono" }, system: { radius: 0, elevation: "flat" } })
    expect(o).toEqual({ fonts: { mono: "JetBrains Mono" }, system: { radius: 0, elevation: "flat" } })
  })
})
