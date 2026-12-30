import { createRoot, type Root } from "react-dom/client"
import { afterEach, describe, expect, it, vi } from "vitest"

import { bootLogoState, useBrand, useBrandLogo, type Brand } from "./brand"
import { wireBrandPreview } from "./brand-preview"

/**
 * Every `pugi:brand` / `pugi:demo` listener takes a message only in a frame, from the parent frame, from a Pugi
 * origin (brand-origin.ts). Here the page is "framed" by pointing window.parent at an iframe's window; a second
 * iframe's window stands for any other sender.
 */
const frames: HTMLIFrameElement[] = []
const roots: Root[] = []

function framed(): { parent: Window; other: Window } {
  const make = () => {
    const f = document.createElement("iframe")
    document.body.appendChild(f)
    frames.push(f)
    return f.contentWindow as Window
  }
  const parent = make()
  const other = make()
  vi.spyOn(window, "parent", "get").mockReturnValue(parent)
  return { parent, other }
}

const tick = () => new Promise((r) => setTimeout(r, 0))

async function send(data: unknown, origin: string, source: Window) {
  window.dispatchEvent(new MessageEvent("message", { data, origin, source }))
  await tick()
}

const ALLOWED = "https://logo.pugi.io"
const LOOKALIKE = "https://pugi.io.evil.com"

afterEach(() => {
  for (const r of roots.splice(0)) r.unmount()
  for (const f of frames.splice(0)) f.remove()
  delete document.documentElement.dataset.brandLogo
  vi.restoreAllMocks()
})

async function mount(el: JSX.Element): Promise<HTMLElement> {
  const box = document.createElement("div")
  document.body.appendChild(box)
  const root = createRoot(box)
  roots.push(root)
  root.render(el)
  await tick()
  return box
}

const base: Brand = { name: "Crumb & Co", logo: null, palette: { primary: "#7a3b12", accent: "#f2b544", ink: "#1d140e", paper: "#fbf4ea" } }

describe("brand.ts listeners", () => {
  it("useBrand: a Pugi origin from the parent applies; a lookalike or another window does not", async () => {
    const { parent, other } = framed()
    const ready = vi.spyOn(parent, "postMessage").mockImplementation(() => {})
    function Probe() {
      return <span>{useBrand(base, { display: "serif", body: "sans-serif" }).name}</span>
    }
    const box = await mount(<Probe />)
    await tick()
    ready.mockClear() // Ignore the listener's initial ready signal; this assertion covers ping responses only.
    await send({ type: "pugi:brand-ping" }, LOOKALIKE, parent)
    await send({ type: "pugi:brand-ping" }, ALLOWED, other)
    expect(ready).not.toHaveBeenCalled()
    await send({ type: "pugi:brand-ping" }, ALLOWED, parent)
    expect(ready).toHaveBeenCalledExactlyOnceWith({ type: "pugi:brand-ready" }, ALLOWED)
    ready.mockClear()
    await send({ type: "pugi:brand", brand: { name: "Evil Lookalike" } }, LOOKALIKE, parent)
    await send({ type: "pugi:brand", brand: { name: "Evil Other" } }, ALLOWED, other)
    expect(box.textContent).toBe("Crumb & Co")
    await send({ type: "pugi:brand", brand: { name: "Rosa Bakes" } }, ALLOWED, parent)
    expect(box.textContent).toBe("Rosa Bakes")
  })

  it("useBrandLogo: a Pugi origin from the parent applies; a lookalike or another window does not", async () => {
    const { parent, other } = framed()
    const ready = vi.spyOn(parent, "postMessage").mockImplementation(() => {})
    function Probe() {
      return <span>{useBrandLogo("Crumb & Co").name}</span>
    }
    const box = await mount(<Probe />)
    await tick()
    ready.mockClear()
    await send({ type: "pugi:brand-ping" }, LOOKALIKE, parent)
    await send({ type: "pugi:brand-ping" }, ALLOWED, other)
    expect(ready).not.toHaveBeenCalled()
    await send({ type: "pugi:brand-ping" }, ALLOWED, parent)
    expect(ready).toHaveBeenCalledExactlyOnceWith({ type: "pugi:brand-ready" }, ALLOWED)
    ready.mockClear()
    await send({ type: "pugi:brand", brand: { name: "Evil Lookalike" } }, "http://pugi.io", parent)
    await send({ type: "pugi:brand", brand: { name: "Evil Other" } }, ALLOWED, other)
    expect(box.textContent).toBe("Crumb & Co")
    await send({ type: "pugi:brand", brand: { name: "Rosa Bakes" } }, "http://localhost:5173", parent)
    expect(box.textContent).toBe("Rosa Bakes")
  })

  it("bootLogoState: a Pugi origin from the parent applies; a lookalike or another window does not", async () => {
    const { parent, other } = framed()
    bootLogoState()
    const logo = { src: "https://cdn.example/l.svg", width: 300, height: 100 }
    await send({ type: "pugi:brand", brand: { logo } }, LOOKALIKE, parent)
    await send({ type: "pugi:brand", brand: { logo } }, ALLOWED, other)
    expect(document.documentElement.dataset.brandLogo).toBeUndefined()
    await send({ type: "pugi:brand", brand: { logo } }, ALLOWED, parent)
    expect(document.documentElement.dataset.brandLogo).toBe("full")
  })
})

describe("brand-preview.ts listener", () => {
  it("wireBrandPreview: a Pugi origin from the parent applies; a lookalike or another window does not", async () => {
    const { parent, other } = framed()
    const ready = vi.spyOn(parent, "postMessage").mockImplementation(() => {})
    document.getElementById("pugi-brand-preview")?.remove()
    wireBrandPreview({ name: "Preview Probe Studio", vars: { primary: ["--probe-primary"] } })
    ready.mockClear()
    const css = () => document.getElementById("pugi-brand-preview")?.textContent ?? ""
    await send({ type: "pugi:brand-ping" }, LOOKALIKE, parent)
    await send({ type: "pugi:brand-ping" }, ALLOWED, other)
    expect(ready).not.toHaveBeenCalled()
    await send({ type: "pugi:brand-ping" }, ALLOWED, parent)
    expect(ready).toHaveBeenCalledExactlyOnceWith({ type: "pugi:brand-ready" }, ALLOWED)
    ready.mockClear()
    await send({ type: "pugi:brand", brand: { palette: { primary: "#112233" } } }, LOOKALIKE, parent)
    await send({ type: "pugi:brand", brand: { palette: { primary: "#112233" } } }, ALLOWED, other)
    expect(css()).toBe("")
    await send({ type: "pugi:brand", brand: { palette: { primary: "#112233" } } }, ALLOWED, parent)
    expect(css()).toContain("--probe-primary:#112233 !important")
    document.getElementById("pugi-brand-preview")?.remove()
  })
})

describe("site-form.ts listener (pugi:demo)", () => {
  it("demo is forced only by a Pugi origin from the parent; a lookalike or another window does not", async () => {
    const { parent, other } = framed()
    vi.resetModules()
    // Registered at import time, only in a frame: import it again now that the page is framed.
    const { configDemo, isDemo } = await import("./site-form")
    if (configDemo() === true) return // a template that writes demo: true in its site.config
    await send({ type: "pugi:demo" }, LOOKALIKE, parent)
    await send({ type: "pugi:brand", brand: { demo: true } }, "https://evil.example", parent)
    await send({ type: "pugi:demo" }, ALLOWED, other)
    expect(isDemo()).toBe(false)
    await send({ type: "pugi:demo" }, ALLOWED, parent)
    expect(isDemo()).toBe(true)
  })
})
