import { afterEach, expect, it, vi } from "vitest"

import { configDemo, configNotesAbout, formWords, isDemo, submitSiteForm } from "./site-form"

type DemoWindow = { __PUGI_DEMO__?: unknown; __PUGI_BRAND__?: unknown }
const w = window as unknown as DemoWindow

afterEach(() => {
  delete w.__PUGI_DEMO__
  delete w.__PUGI_BRAND__
  vi.unstubAllGlobals()
})

const send = () => submitSiteForm({ form: "contact", fields: { Name: "Ann" }, startedAt: Date.now() - 5000 })

it("with the demo flag injected, a form shows its thank-you and makes no request", async () => {
  const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }))
  vi.stubGlobal("fetch", fetchMock)
  Object.assign(w, { __PUGI_DEMO__: true })
  expect(isDemo()).toBe(true)
  expect(await send()).toBe("sent")
  expect(fetchMock).not.toHaveBeenCalled()
})

it("the demo host can also force the demo through the brand override", () => {
  Object.assign(w, { __PUGI_BRAND__: { demo: true } })
  expect(isDemo()).toBe(true)
})

it("without the injected flag the form posts to the forms endpoint", async () => {
  const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }))
  vi.stubGlobal("fetch", fetchMock)
  if (configDemo() === true) return // a template that writes demo: true in its site.config
  expect(isDemo()).toBe(false)
  expect(await send()).toBe("sent")
  expect(fetchMock).toHaveBeenCalledTimes(1)
  expect((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].method).toBe("POST")
})

it("refuses a payload whose message, notes or details describe an emergency: no request, demo or not", async () => {
  const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }))
  vi.stubGlobal("fetch", fetchMock)
  const urgent = (fields: Record<string, string>) => submitSiteForm({ form: "booking", fields, startedAt: Date.now() - 5000 })
  // A site whose notes are about pets (site.config formNotesAbout) counts no symptom, only a crisis or a danger.
  if (configNotesAbout() === "people") expect(await urgent({ Name: "Ann", Message: "crushing chest pain and I can't breathe" })).toBe("urgent")
  expect(await urgent({ Name: "Ann", notes: "there is smoke pouring out of the socket" })).toBe("urgent")
  expect(await urgent({ Name: "Ann", details: "I want to end my life" })).toBe("urgent")
  Object.assign(w, { __PUGI_DEMO__: true })
  expect(await urgent({ Name: "Ann", Message: "I want to end my life" })).toBe("urgent")
  expect(fetchMock).not.toHaveBeenCalled()
})

it("sends an ordinary message, and a name or an email that happens to look like a red flag", async () => {
  const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }))
  vi.stubGlobal("fetch", fetchMock)
  if (configDemo() === true) return
  expect(await submitSiteForm({ form: "contact", fields: { Name: "Tia Stroke", Email: "stroke@example.com", Message: "can I bring my dog" }, startedAt: Date.now() - 5000 })).toBe("sent")
  expect(await submitSiteForm({ form: "contact", fields: { Message: "what time do you close" }, startedAt: Date.now() - 5000 })).toBe("sent")
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it("the urgent words carry the emergency number, in the page's language", () => {
  expect(formWords("en").urgent).toMatch(/not been sent\. Call .+ now\./)
  expect(formWords("ru").urgent).toMatch(/не отправлена/)
  expect(formWords("xx").urgent).toBe(formWords("en").urgent)
})

it("reads an explicit demo boolean from any exported config object, the default export first", () => {
  expect(configDemo({ "/src/site.config.ts": { default: { demo: false }, site: { demo: true } } })).toBe(false)
  expect(configDemo({ "/src/site.config.ts": { site: { name: "x", demo: true } } })).toBe(true)
  expect(configDemo({ "/src/site.config.ts": { site: { name: "x" } } })).toBeUndefined()
  expect(configDemo({})).toBeUndefined()
})
