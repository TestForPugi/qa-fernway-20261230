import { afterEach, describe, expect, it, vi } from "vitest"
import { brandFromUrl } from "./brand"
import { previewCss, stopBrandPreview, wireBrandPreview, type BrandMap } from "./brand-preview"

const map: BrandMap = { name: "Valente Dental Studio", vars: { primary: ["--c-teal", "--primary:hsl"], ink: ["--ink-rgb:rgb"] } }
const b64url = (o: unknown) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")

describe("brand preview", () => {
  let parentDescriptor: PropertyDescriptor | undefined

  afterEach(() => {
    stopBrandPreview()
    window.__PUGI_BRAND__ = undefined
    document.body.innerHTML = ""
    document.getElementById("pugi-brand-preview")?.remove()
    if (parentDescriptor) Object.defineProperty(window, "parent", parentDescriptor)
    parentDescriptor = undefined
  })
  it("reads ?brand= as base64url JSON and cleans it", () => {
    const o = brandFromUrl(`?brand=${b64url({ name: "Rosa Dental", palette: { primary: "#112233", accent: "red" }, logo: { src: "javascript:x" } })}`)
    expect(o).toEqual({ name: "Rosa Dental", palette: { primary: "#112233" } })
    expect(brandFromUrl("?brand=%%%")).toBeNull()
    expect(brandFromUrl("")).toBeNull()
  })
  it("sets the mapped variables over the inline palette, in each format", () => {
    const css = previewCss(map, { palette: { primary: "#ff0000", ink: "#102030" } })
    expect(css).toContain('[style*="--c-teal:"]')
    expect(css).toContain("--c-teal:#ff0000 !important")
    expect(css).toContain("--primary:0.0 100.0% 50.0% !important")
    expect(css).toContain("--ink-rgb:16 32 48 !important")
  })
  it("paints the logo only when there is one", () => {
    expect(previewCss(map, { palette: { primary: "#fff" } })).not.toContain("data-pugi-logo")
    expect(previewCss(map, { logo: { src: "https://cdn.example/l.svg", width: 300, height: 100 } })).toContain('url("https://cdn.example/l.svg")')
  })

  it("rebrands both explicitly marked wordmarks without rewriting page copy", () => {
    document.body.innerHTML = `
      <header><a data-pugi-brand-logo aria-label="Larkfield Family Dental, home">
        <svg aria-hidden="true"><circle /></svg>
        <span data-pugi-brand-name><span data-pugi-brand-first>Larkfield</span><span data-pugi-brand-rest>Family Dental</span></span>
      </a></header>
      <main><p>Welcome to Larkfield Family Dental. We care for every smile.</p></main>
      <footer><a data-pugi-brand-logo aria-label="Larkfield Family Dental, home">
        <svg aria-hidden="true"><circle /></svg>
        <span data-pugi-brand-name><span data-pugi-brand-first>Larkfield</span><span data-pugi-brand-rest>Family Dental</span></span>
      </a></footer>`
    window.__PUGI_BRAND__ = {
      name: "Bright Tooth Studio",
      logo: { src: "https://cdn.example/tooth.svg", width: 120, height: 40 },
    }

    wireBrandPreview({ name: "Larkfield Family Dental", vars: {} })

    expect([...document.querySelectorAll("[data-pugi-brand-first]")].map((el) => el.textContent)).toEqual(["Bright", "Bright"])
    expect([...document.querySelectorAll("[data-pugi-brand-rest]")].map((el) => el.textContent)).toEqual(["Tooth Studio", "Tooth Studio"])
    expect([...document.querySelectorAll("[data-pugi-logo]")]).toHaveLength(2)
    expect([...document.querySelectorAll("[data-pugi-brand-logo]")].map((el) => el.getAttribute("aria-label"))).toEqual([
      "Bright Tooth Studio, home",
      "Bright Tooth Studio, home",
    ])
    expect(document.querySelectorAll("header svg, footer svg").length).toBe(2)
    const oldHeaderMark = document.querySelector("header svg")
    expect(oldHeaderMark).not.toBeNull()
    if (oldHeaderMark) expect(getComputedStyle(oldHeaderMark).display).toBe("none")
    expect(document.querySelector("main p")?.textContent).toBe("Welcome to Larkfield Family Dental. We care for every smile.")
    expect(document.getElementById("pugi-brand-preview")?.textContent).toContain('[data-pugi-logo] *{visibility:hidden}')
  })

  it("hides an empty second name line and updates it when another brand is applied", () => {
    document.body.innerHTML = `
      <header><a data-pugi-brand-logo aria-label="Larkfield Family Dental, home">
        <svg aria-hidden="true"><circle /></svg>
        <span data-pugi-brand-name><span data-pugi-brand-first>Larkfield</span><span data-pugi-brand-rest>Family Dental</span></span>
      </a></header>
      <footer><a data-pugi-brand-logo aria-label="Larkfield Family Dental, home">
        <svg aria-hidden="true"><circle /></svg>
        <span data-pugi-brand-name><span data-pugi-brand-first>Larkfield</span><span data-pugi-brand-rest>Family Dental</span></span>
      </a></footer>`
    window.__PUGI_BRAND__ = { name: "Ace", logo: { src: "https://cdn.example/ace.svg" } }
    parentDescriptor = Object.getOwnPropertyDescriptor(window, "parent")
    const parentFrame = document.createElement("iframe")
    document.body.appendChild(parentFrame)
    const parent = parentFrame.contentWindow
    expect(parent).not.toBeNull()
    if (!parent) throw new Error("test iframe did not create its window")
    Object.defineProperty(window, "parent", { configurable: true, value: parent })

    wireBrandPreview({ name: "Larkfield Family Dental", vars: {} })

    expect([...document.querySelectorAll("[data-pugi-brand-first]")].map((el) => el.textContent)).toEqual(["Ace", "Ace"])
    expect([...document.querySelectorAll<HTMLElement>("[data-pugi-brand-rest]")].every((el) => el.hidden)).toBe(true)

    window.dispatchEvent(new MessageEvent("message", {
      source: parent,
      origin: "https://logo.pugi.io",
      data: { type: "pugi:brand", brand: { name: "Bright Tooth Studio", logo: { src: "https://cdn.example/tooth.svg" } } },
    }))

    expect([...document.querySelectorAll("[data-pugi-brand-first]")].map((el) => el.textContent)).toEqual(["Bright", "Bright"])
    expect([...document.querySelectorAll("[data-pugi-brand-rest]")].map((el) => el.textContent)).toEqual([
      "Tooth Studio",
      "Tooth Studio",
    ])
    expect([...document.querySelectorAll<HTMLElement>("[data-pugi-brand-rest]")].every((el) => !el.hidden)).toBe(true)
  })
})

describe("pugi:brand messages count only from the parent frame and Pugi's origins", () => {
  const parent = {} as Window
  const framed = { parent } as Pick<Window, "parent">

  it("an allowed origin from the parent frame applies", async () => {
    const { isTrustedBrandMessage } = await import("./brand-preview")
    for (const origin of ["https://pugi.io", "https://logo.pugi.io", "https://beta.pugi.dev", "https://x.pugi.app", "https://pugi.ai"]) {
      expect(isTrustedBrandMessage({ source: parent, origin }, framed)).toBe(true)
    }
  })

  it("localhost and 127.0.0.1 are allowed on any port", async () => {
    const { isTrustedBrandMessage } = await import("./brand-preview")
    for (const origin of ["http://localhost:5173", "http://localhost", "http://127.0.0.1:3000"]) {
      expect(isTrustedBrandMessage({ source: parent, origin }, framed)).toBe(true)
    }
  })

  it("a non-Pugi origin is ignored", async () => {
    const { isTrustedBrandMessage } = await import("./brand-preview")
    for (const origin of ["https://evil.com", "https://example.org", "null", ""]) {
      expect(isTrustedBrandMessage({ source: parent, origin }, framed)).toBe(false)
    }
  })

  it("a lookalike origin is ignored", async () => {
    const { isTrustedBrandMessage } = await import("./brand-preview")
    for (const origin of ["https://pugi.io.evil.com", "http://pugi.io", "https://evilpugi.io", "https://pugi.io:443/x", "http://localhost.evil.com", "ftp://pugi.io"]) {
      expect(isTrustedBrandMessage({ source: parent, origin }, framed)).toBe(false)
    }
  })

  it("a message not from the parent window, or with no frame, is ignored", async () => {
    const { isTrustedBrandMessage } = await import("./brand-preview")
    expect(isTrustedBrandMessage({ source: {} as Window, origin: "https://pugi.io" }, framed)).toBe(false)
    expect(isTrustedBrandMessage({ source: null, origin: "https://pugi.io" }, framed)).toBe(false)
    const top = {} as { parent: Window }
    top.parent = top as unknown as Window
    expect(isTrustedBrandMessage({ source: top.parent, origin: "https://pugi.io" }, top)).toBe(false)
    // jsdom's own window is not framed.
    expect(isTrustedBrandMessage({ source: window.parent, origin: "https://pugi.io" })).toBe(false)
  })
})

describe("a badge and a readable label (CEO 09.12, «Kukushka» on the grill)", () => {
  it("a badge logo is shown larger, with its name inside, never beside it", async () => {
    const { cleanOverride, isMarkOnly } = await import("./brand")
    const o = cleanOverride({ name: "Kukushka", logo: { src: "data:image/svg+xml;base64,PHN2Zy8+", width: 96, height: 96, markOnly: false, badge: true } })
    expect(o?.logo?.badge).toBe(true)
    expect(isMarkOnly(o?.logo)).toBe(false)
    expect(previewCss(map, { logo: { src: "x.svg", width: 96, height: 96, badge: true } })).toContain("min-height:2.8em")
    expect(previewCss(map, { logo: { src: "x.svg", width: 300, height: 96 } })).toContain("min-height:1.6em")
  })

  it("a label under 4.5:1 on a brand fill becomes white or dark ink; a readable one is left alone", async () => {
    const { labelOn } = await import("./brand-labels")
    const { contrast } = await import("../design/color")
    for (const fill of ["#b3261e", "#e2592c", "#1f4f8f", "#f2c230"]) {
      const out = labelOn(fill, fill) ?? fill
      expect(contrast(out, fill)).toBeGreaterThanOrEqual(4.5)
    }
    expect(labelOn("#1f4f8f", "#ffffff")).toBeNull()
  })
})

describe("the preview's observer is torn down with the page", () => {
  const tick = () => new Promise((r) => setTimeout(r, 0))
  const errors: unknown[] = []
  const onError = (e: ErrorEvent) => errors.push(e.error ?? e.message)

  afterEach(() => {
    stopBrandPreview()
    vi.unstubAllGlobals()
    window.__PUGI_BRAND__ = undefined
    window.removeEventListener("error", onError)
    errors.length = 0
    document.body.innerHTML = ""
    document.getElementById("pugi-brand-preview")?.remove()
  })

  function wired() {
    window.addEventListener("error", onError)
    document.body.innerHTML = "<p>Valente Dental Studio</p>"
    window.__PUGI_BRAND__ = { name: "Rosa Dental", palette: { primary: "#112233" } }
    wireBrandPreview(map)
    expect(document.body.textContent).toBe("Rosa Dental")
  }

  it("after stopBrandPreview a DOM change is left alone, with no error", async () => {
    wired()
    const live = document.createElement("p")
    live.textContent = "Valente Dental Studio"
    document.body.appendChild(live)
    await tick()
    expect(live.textContent).toBe("Rosa Dental")

    stopBrandPreview()
    const late = document.createElement("p")
    late.textContent = "Valente Dental Studio"
    document.body.appendChild(late)
    await tick()
    expect(late.textContent).toBe("Valente Dental Studio")
    expect(errors).toEqual([])
  })

  it("a mutation queued as the page goes away does not touch the missing document", async () => {
    wired()
    const body = document.body
    const late = document.createElement("p")
    late.textContent = "Valente Dental Studio"
    body.appendChild(late)
    // As after a test file's jsdom is torn down: the observer's callback runs with no `document`.
    vi.stubGlobal("document", undefined)
    await tick()
    vi.unstubAllGlobals()
    expect(late.textContent).toBe("Valente Dental Studio")
    expect(errors).toEqual([])
  })
})
