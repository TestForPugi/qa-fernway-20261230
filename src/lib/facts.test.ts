import { describe, expect, it } from "vitest"
import { answer } from "@/components/ask/ask-engine"
import { factSentences, hoursText, jsonLdOf, llmsText, placeText, priceText, type SiteFacts } from "./facts"

const f: SiteFacts = {
  name: "Test Dental",
  type: "Dentist",
  description: "Test Dental is a dental practice in Lisbon.",
  lang: "en",
  phone: "+351 213 000 000",
  email: "hello@test.example",
  currency: "EUR",
  place: { street: "Rua A 1", locality: "Lisboa", postalCode: "1200-000", country: "PT", geo: { lat: 38.7, lng: -9.1 } },
  hours: [{ days: [1, 2, 3, 4, 5], opens: "09:00", closes: "19:00" }, { days: [6], opens: "09:30", closes: "13:30" }],
  services: [
    { name: "Check-up", price: 55 },
    { name: "White filling", price: 90, priceTo: 150 },
    { name: "Ceramic crown", price: 690, from: true },
  ],
  faq: [{ q: "Do you take new patients?", a: "Yes, Test Dental takes new patients every week." }],
  booking: { label: "Book a visit", href: "#book" },
  assistant: { enabled: true },
}

describe("facts", () => {
  it("writes hours and prices as words", () => {
    expect(hoursText(f.hours)).toBe("Mon–Fri 09:00–19:00, Sat 09:30–13:30")
    expect(priceText(f.services![1], "EUR")).toContain("–")
    expect(priceText(f.services![2], "EUR")).toMatch(/^from /)
  })
  it("writes a UK town and county with a comma between them", () => {
    const gb = { street: "4 Market Street", locality: "Leicester", region: "Leicestershire", postalCode: "LE1 6RP", country: "GB" }
    expect(placeText(gb)).toBe("4 Market Street, Leicester, Leicestershire LE1 6RP")
    expect(placeText({ ...gb, region: undefined })).toBe("4 Market Street, Leicester LE1 6RP")
  })
  it("gives quotable sentences with the same name, address and phone", () => {
    const s = factSentences(f).join(" ")
    expect(s).toContain("Test Dental is at Rua A 1, 1200-000 Lisboa")
    expect(s).toContain("Closed Sunday.")
    expect(s).toContain("+351 213 000 000")
    expect(s).toContain("use “Book a visit” on the site")
    expect(factSentences({ ...f, lang: "de" }, "de").join(" ")).toContain("„Book a visit“")
  })
  it("builds JSON-LD with address, geo, hours, offers and the FAQ", () => {
    const { main, extra } = jsonLdOf(f)
    expect(main["@type"]).toBe("Dentist")
    expect((main.address as Record<string, unknown>).addressCountry).toBe("PT")
    expect(main.geo).toBeTruthy()
    expect(main.openingHoursSpecification).toHaveLength(2)
    expect(JSON.stringify(main.hasOfferCatalog)).toContain("Ceramic crown")
    expect(extra.some((e) => e["@type"] === "FAQPage")).toBe(true)
  })
  it("writes llms.txt with facts, prices, booking and questions", () => {
    const t = llmsText(f, "https://test.example", false)
    expect(t).toMatch(/^# Test Dental/)
    expect(t).toContain("## Services and prices")
    expect(t).toContain("https://test.example/#book")
    expect(t).toContain("Do you take new patients?")
  })
})

describe("ask engine", () => {
  it("answers a price question with the matching service", () => {
    const a = answer("How much is a filling?", f)
    expect(a.source).toBe("price")
    expect(a.text).toContain("White filling")
    expect(a.action?.href).toBe("#book")
  })
  it("answers hours, place and FAQ from the facts", () => {
    expect(answer("Are you open on Saturday?", f).text).toContain("Sat 09:30–13:30")
    expect(answer("Where are you located?", f).text).toContain("Rua A 1")
    expect(answer("do you take new patients", f).source).toBe("faq")
  })
  it("hands over instead of inventing", () => {
    const a = answer("Can you fix my car?", f)
    expect(a.source).toBe("none")
    expect(a.text).toContain("+351 213 000 000")
  })
})
