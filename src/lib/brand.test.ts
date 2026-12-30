import { describe, expect, it } from "vitest"
import { brandVars, cleanOverride, mergeBrand, type Brand } from "./brand"

const base: Brand = {
  name: "Crumb & Co",
  logo: null,
  palette: { primary: "#7a3b12", accent: "#f2b544", ink: "#1d140e", paper: "#fbf4ea", crust: "#c27a3a" },
  fonts: { display: "Fraunces", body: "Inter" },
}

describe("brand slot", () => {
  it("keeps only safe override parts", () => {
    const o = cleanOverride({
      name: "  Rosa Bakes ",
      logo: { src: "javascript:alert(1)" },
      palette: { primary: "#112233", accent: "red", "bad key": "#000" },
      fonts: { display: "Playfair Display", body: "x;}body{", href: "https://evil.example/x.css" },
    })
    expect(o).toEqual({ name: "Rosa Bakes", palette: { primary: "#112233" }, fonts: { display: "Playfair Display" } })
  })
  it("accepts https and data:image logos", () => {
    expect(cleanOverride({ logo: { src: "https://cdn.example/l.svg", width: 200, height: 60 } })?.logo).toEqual({ src: "https://cdn.example/l.svg", width: 200, height: 60 })
    expect(cleanOverride({ logo: { src: "data:image/png;base64,AAA" } })?.logo?.src).toMatch(/^data:image\/png/)
  })
  it("merges over the template and writes CSS variables", () => {
    const b = mergeBrand(base, cleanOverride({ name: "Rosa Bakes", palette: { primary: "#112233" } }))
    expect(b.name).toBe("Rosa Bakes")
    expect(b.palette.accent).toBe("#f2b544")
    const v = brandVars(b, { display: "serif", body: "sans-serif" })
    expect(v["--brand-primary"]).toBe("#112233")
    expect(v["--brand-crust"]).toBe("#c27a3a")
    expect(v["--font-display"]).toBe('"Fraunces", serif')
  })
  it("ignores junk", () => {
    expect(cleanOverride(null)).toBeNull()
    expect(cleanOverride("x")).toBeNull()
    expect(cleanOverride({ palette: { primary: "blue" } })).toBeNull()
  })
})

describe("mark-only logos and the logo state", () => {
  it("a square logo or markOnly counts as a mark; a wide one does not", async () => {
    const { isMarkOnly, cleanOverride } = await import("./brand")
    expect(isMarkOnly({ src: "/l.svg", width: 512, height: 512 })).toBe(true)
    expect(isMarkOnly({ src: "/l.svg", width: 600, height: 160 })).toBe(false)
    expect(isMarkOnly({ src: "/l.svg", width: 600, height: 160, markOnly: true })).toBe(true)
    expect(isMarkOnly({ src: "/l.svg" })).toBe(false)
    expect(isMarkOnly({ src: "" , markOnly: true })).toBe(false)
    expect(cleanOverride({ logo: { src: "https://cdn.example/m.svg", markOnly: true } })?.logo?.markOnly).toBe(true)
  })
  it("a customer logo marks <html> and becomes the favicon; none clears the mark", async () => {
    const { applyLogoState } = await import("./brand")
    const base = { name: "Own", logo: null, palette: { primary: "#111111", accent: "#222222", ink: "#000000", paper: "#ffffff" } }
    document.head.innerHTML = '<link rel="icon" href="/favicon.svg" type="image/svg+xml">'
    applyLogoState({ ...base, logo: { src: "https://cdn.example/l.png", width: 64, height: 64 } }, base)
    expect(document.documentElement.dataset.brandLogo).toBe("mark")
    expect(document.querySelector<HTMLLinkElement>('link[rel="icon"]')!.getAttribute("href")).toBe("https://cdn.example/l.png")
    applyLogoState(base, base)
    expect(document.documentElement.dataset.brandLogo).toBeUndefined()
  })
})
