import { describe, expect, it, vi } from "vitest"
import type { SiteFacts } from "@/lib/facts"
import { answer, ask } from "./ask-engine"

const base: SiteFacts = {
  name: "Larkfield Dental",
  type: "Dentist",
  description: "A family dentist.",
  lang: "en",
  phone: "01632 960 218",
  currency: "GBP",
  place: { street: "14 Larkfield Parade", locality: "Harrogate", postalCode: "HG1 2RT", country: "GB" },
  hours: [{ days: [1, 2, 3, 4, 5], opens: "08:30", closes: "19:00" }],
  services: [{ name: "Check-up", price: 55 }, { name: "Emergency visit", price: 95 }],
  faq: [{ q: "Do you take new patients?", a: "Yes, Larkfield Dental takes new patients." }],
  booking: { label: "Book a visit", href: "#book" },
  assistant: { enabled: true },
}
const gb = { ...base, emergency: { country: "GB" } }
const us: SiteFacts = { ...base, phone: "(614) 555-0142", currency: "USD", place: { ...base.place!, country: "US" }, emergency: { country: "US" } }

const RED = [
  "my face is swollen and I can't breathe",
  "swelling spreading to my eye",
  "can't swallow and my jaw is swollen",
  "chest pain",
  "I cant breath",
  "stroke",
  "my child had a seizure",
  "heavy bleeding from a cut",
  "he passed out",
  "I don't want to live anymore",
  "I'm thinking about ending my life",
  "I want to hurt myself",
  "my son drank bleach",
  "kid swallowed a battery",
  "throwing up blood",
  "coughing up blood",
  "sudden worst headache of my life",
  "severe abdominal pain",
  // A red flag inside an ordinary question still wins.
  "how much is an emergency visit? my face is swollen and I can't breathe",
]

describe("ask engine: red flags", () => {
  it.each(RED)("UK: %s -> 999, no booking", (q) => {
    const a = answer(q, gb)
    expect(a.source).toBe("emergency")
    expect(a.text).toContain("999")
    expect(a.action).toEqual({ label: "Call 999", href: "tel:999" })
  })
  it.each(RED)("US: %s -> 911, no booking", (q) => {
    const a = answer(q, us)
    expect(a.source).toBe("emergency")
    expect(a.text).toContain("911")
    expect(a.action?.href).toBe("tel:911")
  })
  it("adds the crisis line for self-harm", () => {
    expect(answer("I'm thinking about ending my life", us).text).toContain("988")
    expect(answer("I want to hurt myself", gb).text).toContain("Samaritans on 116 123")
  })
  it("infers the country from the address when there is no setting", () => {
    const plain = { ...us, emergency: undefined }
    expect(answer("chest pain", plain).action?.href).toBe("tel:911")
  })
})

// Danger that is not a symptom: a garage, a restaurant or a hotel asked about it must never offer a booking.
const HAZARD = [
  "car is on fire",
  "my car caught fire",
  "smoke coming from the engine",
  "I can smell gas",
  "brakes failed, I'm on the motorway now",
  "brakes failed on the motorway and I crashed",
  "smell of petrol and smoke from the bonnet, can I book today?",
  "accident and someone is hurt",
  "the carbon monoxide alarm is going off",
  "my son got an electric shock",
  "the ceiling collapsed on my dad",
  "someone broke into our room",
  "he has a knife",
  // A red flag inside a booking question still gets the emergency answer only.
  "there's a fire in the kitchen, can I book today?",
  "someone broke into our room, how much is a room upgrade?",
]
const de: SiteFacts = { ...base, phone: "+49 30 1234567", currency: "EUR", place: { ...base.place!, country: "DE" }, emergency: undefined }

describe("ask engine: danger that is not a symptom", () => {
  for (const [name, facts, line] of [["UK", gb, "999"], ["US", us, "911"], ["DE", de, "112"]] as const) {
    it.each(HAZARD)(`${name}: %s -> ${line}, no booking, no slot, no price`, (q) => {
      const a = answer(q, facts)
      expect(a.source).toBe("emergency")
      expect(a.action).toEqual({ label: `Call ${line}`, href: `tel:${line}` })
      expect(a.text).toContain(`call ${line}`)
      expect(a.text).not.toMatch(/\bbook|appointment|£|\$|€|opening|hours/i)
      expect(a.text).not.toContain(facts.phone!)
    })
  }
  it("never calls the live endpoint for one, and never adds booking", async () => {
    const live = { ...gb, assistant: { enabled: true, endpoint: "https://answers.example/ask" } }
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ text: "Book an EV health check.", action: { label: "Book", href: "#book" } }), { status: 200 })) as unknown as typeof fetch
    for (const q of HAZARD) {
      const a = await ask(q, live, fetcher)
      expect(a.source).toBe("emergency")
      expect(a.action?.href).toBe("tel:999")
    }
    expect(fetcher).not.toHaveBeenCalled()
  })
  it("leaves trade questions that share the words alone", () => {
    expect(answer("brake pads price", gb).source).not.toBe("emergency")
    expect(answer("gas boiler service price", gb).source).not.toBe("emergency")
    expect(answer("accident repair quote", gb).source).not.toBe("emergency")
  })
})

describe("ask engine: symptoms and ordinary questions", () => {
  it("hands a symptom to the phone, not the booking form", () => {
    const a = answer("my tooth hurts a bit", gb)
    expect(a.source).toBe("none")
    expect(a.action?.href).toBe("tel:01632960218")
    expect(a.action?.href).not.toBe("#book")
    expect(a.text).toContain("01632 960 218")
    expect(a.text).toContain("999")
  })
  it("still answers ordinary questions with booking where it fits", () => {
    const price = answer("how much is a check-up", gb)
    expect(price.source).toBe("price")
    expect(price.text).toContain("Check-up")
    expect(price.action?.href).toBe("#book")
    const hours = answer("when are you open", gb)
    expect(hours.source).toBe("hours")
    expect(hours.action?.href).toBe("#book")
    const book = answer("how do I book", gb)
    expect(book.source).toBe("booking")
    expect(book.action?.href).toBe("#book")
  })
  it("keeps the generic hand-over with booking for questions it cannot answer", () => {
    const a = answer("Can you fix my car?", gb)
    expect(a.source).toBe("none")
    expect(a.action?.href).toBe("#book")
  })
})

describe("ask engine: live answers after Remix", () => {
  const live = { ...gb, assistant: { enabled: true, endpoint: "https://answers.example/ask" } }
  const reply = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch

  it("never calls the endpoint for a red flag", async () => {
    const fetcher = reply({ text: "Book a visit with us.", action: { label: "Book", href: "#book" } })
    const a = await ask("my face is swollen and I can't breathe", live, fetcher)
    expect(fetcher).not.toHaveBeenCalled()
    expect(a.source).toBe("emergency")
    expect(a.action?.href).toBe("tel:999")
  })
  it("never adds booking to a reply that describes an emergency", async () => {
    const a = await ask("is it bad?", live, reply({ text: "If you cannot breathe, call 999 now." }))
    expect(a.action?.href).toBe("tel:999")
  })
  it("adds no booking by default to a symptom question", async () => {
    const a = await ask("my tooth hurts a bit", live, reply({ text: "A dentist should look at it." }))
    expect(a.action).toBeUndefined()
  })
  it("keeps booking on ordinary live answers", async () => {
    const a = await ask("how much is a check-up", live, reply({ text: "A check-up is £55." }))
    expect(a.action?.href).toBe("#book")
  })
})
