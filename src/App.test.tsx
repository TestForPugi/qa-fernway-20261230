import { afterEach, describe, expect, it, vi } from "vitest"
import { act } from "react"
import { createRoot, type Root } from "react-dom/client"
import App from "./App"
import { site } from "./site.config"

// React 18 act() outside a testing library.
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

// Wednesday 9 Dec 2026, 8 am: the calendar starts on an open day.
const TODAY = new Date(2026, 11, 9, 8, 0)
let root: Root | null = null
let host: HTMLDivElement | null = null

function mount() {
  host = document.createElement("div")
  document.body.appendChild(host)
  act(() => {
    root = createRoot(host!)
    root.render(<App today={TODAY} />)
  })
  return host
}
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
})

function buttons(scope: ParentNode, match: RegExp | string): HTMLButtonElement[] {
  return [...scope.querySelectorAll("button")].filter((b) =>
    typeof match === "string" ? (b.getAttribute("aria-label") ?? b.textContent ?? "").trim() === match : match.test(b.getAttribute("aria-label") ?? b.textContent ?? ""),
  ) as HTMLButtonElement[]
}
function click(el: Element | undefined) {
  if (!el) throw new Error("element not found")
  act(() => (el as HTMLElement).click())
}
function type(el: HTMLInputElement, value: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
  act(() => {
    set.call(el, value)
    el.dispatchEvent(new Event("input", { bubbles: true }))
  })
}
const section = (id: string) => document.getElementById(id)!

describe("Plume page", () => {
  it("menu keeps a running total", () => {
    mount()
    click(buttons(section("services"), /Signature cut/)[0])
    click(buttons(section("services"), /Gel manicure/)[0])
    expect(document.querySelector('[data-testid="menu-total"]')!.textContent).toBe("$133")
  })

  it("books services, stylist, time and shows the confirmation", () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] })
    mount()
    const p = section("booking")
    click(buttons(p, /Chrome French/)[0])
    click(buttons(p, "Choose a stylist")[0])
    const jo = [...p.querySelectorAll("label")].find((l) => l.textContent?.includes("Jo T."))!
    click(jo.querySelector("input")!)
    click(buttons(p, "Pick a time")[0])
    const times = [...p.querySelectorAll<HTMLButtonElement>('[aria-label="Start time"] button')].filter((b) => !b.disabled)
    expect(times.length).toBeGreaterThan(0)
    const chosen = times[0].textContent!
    click(times[0])
    click(buttons(p, "Add your details")[0])
    type(p.querySelector("#b-name")!, "Tasha Reid")
    type(p.querySelector("#b-phone")!, "718 555 0199")
    type(p.querySelector("#b-email")!, "tasha@example.com")
    click(p.querySelector('button[type="submit"]')!)
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    vi.useRealTimers()
    const done = p.querySelector('[data-testid="confirmation"]')!
    expect(done.textContent).toContain("You’re booked, Tasha.")
    expect(done.querySelector('[data-testid="confirmed-when"]')!.textContent).toContain(chosen)
    expect(done.textContent).toContain("Jo T.")
    expect(done.textContent).toContain("$62")
  })

  it("refuses to book with an empty form", () => {
    mount()
    const p = section("booking")
    click(buttons(p, /Short cut/)[0])
    click(buttons(p, "Choose a stylist")[0])
    click(buttons(p, "Pick a time")[0])
    click([...p.querySelectorAll<HTMLButtonElement>('[aria-label="Start time"] button')].find((b) => !b.disabled))
    click(buttons(p, "Add your details")[0])
    click(p.querySelector('button[type="submit"]')!)
    expect(p.textContent).toContain("Add your name")
    expect(p.querySelector('[data-testid="confirmation"]')).toBeNull()
  })

  it("stylist card preselects the stylist", () => {
    mount()
    click(buttons(section("stylists"), "Book with Dani")[0])
    const p = section("booking")
    click(buttons(p, /Gloss & tone/)[0])
    click(buttons(p, "Choose a stylist")[0])
    const dani = [...p.querySelectorAll("label")].find((l) => l.textContent?.includes("Dani K."))!
    expect(dani.querySelector("input")!.checked).toBe(true)
  })

  it("gallery filter shows only the picked kind", () => {
    mount()
    click(buttons(section("gallery"), "Hair")[0])
    const n = site.gallery.filter((i) => i.tag === "hair").length
    expect(document.querySelectorAll('[data-testid="gallery-grid"] > li')).toHaveLength(n)
  })

  it("a feature switched off removes its section and nav link", () => {
    site.features.gallery = false
    site.features.stylists = false
    mount()
    expect(document.getElementById("gallery")).toBeNull()
    expect(document.getElementById("stylists")).toBeNull()
    expect(document.querySelectorAll('a[href="#gallery"]')).toHaveLength(0)
    site.features.gallery = true
    site.features.stylists = true
  })

  it("the «Ask us» button shows when the assistant is on and is gone when off", () => {
    const has = () => [...document.querySelectorAll("button")].some((b) => b.textContent?.includes("Ask us"))
    mount()
    expect(has()).toBe(true)
    act(() => root?.unmount())
    host?.remove()
    site.features.assistant = false
    mount()
    expect(has()).toBe(false)
    site.features.assistant = true
  })
})
