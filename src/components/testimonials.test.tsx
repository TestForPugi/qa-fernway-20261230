import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, expect, it } from "vitest"

import { TESTIMONIAL_PROMPTS, Testimonials, navLinks, visibleTestimonials, type Testimonial } from "./testimonials"

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let host: HTMLElement | null = null
afterEach(() => {
  host?.remove()
  host = null
})

async function mount(items: Testimonial[] | null | undefined) {
  host = document.createElement("div")
  document.body.appendChild(host)
  await act(async () => {
    createRoot(host!).render(<Testimonials items={items} title="What guests say" />)
  })
  return host
}

it("an empty list renders nothing: no heading, no landmark, no markup", async () => {
  const el = await mount([])
  expect(el.innerHTML).toBe("")
  expect(el.querySelector("h2, section, [data-testimonials]")).toBeNull()
  expect(el.textContent).not.toContain("What guests say")
})

it("a missing list renders nothing as well", async () => {
  expect((await mount(undefined)).innerHTML).toBe("")
})

it("filled: each quote shows with its name and place", async () => {
  const el = await mount([
    { quote: "Quick, tidy and kind to the dog.", name: "Maria", place: "Leeds" },
    { quote: "Back the same week.", name: "Tom" },
  ])
  expect(el.querySelector("h2")?.textContent).toBe("What guests say")
  const figs = [...el.querySelectorAll("figure")]
  expect(figs).toHaveLength(2)
  expect(figs[0].textContent).toContain("Quick, tidy and kind to the dog.")
  expect(figs[0].textContent).toContain("Maria, Leeds")
  expect(figs[1].textContent).toContain("Tom")
  expect(figs[1].textContent).not.toContain("Tom,")
})

it("the owner prompts never reach the page, even when left in the config", async () => {
  const el = await mount([{ quote: TESTIMONIAL_PROMPTS.quote, name: TESTIMONIAL_PROMPTS.name }])
  expect(el.innerHTML).toBe("")
  const filled = await mount([
    { quote: "Real words.", name: "Ann, York" },
    { quote: TESTIMONIAL_PROMPTS.quote, name: TESTIMONIAL_PROMPTS.name },
  ])
  for (const p of Object.values(TESTIMONIAL_PROMPTS)) expect(filled.textContent).not.toContain(p)
  expect(filled.querySelectorAll("figure")).toHaveLength(1)
})

it("visibleTestimonials drops entries without a quote or a name", () => {
  expect(visibleTestimonials([{ quote: "", name: "A" }, { quote: "x", name: " " }, { quote: "ok", name: "B" }])).toEqual([{ quote: "ok", name: "B" }])
  expect(visibleTestimonials(null)).toEqual([])
})

it("navLinks removes the entry for the block while it is hidden and keeps it when filled", () => {
  const links = [{ id: "menu", href: "#menu" }, { id: "reviews", href: "#reviews" }, { href: "#book" }]
  expect(navLinks(links, false, "reviews").map((l) => l.href)).toEqual(["#menu", "#book"])
  expect(navLinks(links, true, "reviews")).toHaveLength(3)
  expect(navLinks([{ href: "#guests" }, { href: "#menu" }], false, "guests")).toEqual([{ href: "#menu" }])
})
