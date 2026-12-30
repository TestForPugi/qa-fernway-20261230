import { describe, expect, it } from "vitest"
import { site } from "./site.config"
import { confirmBooking, daySlots, eligible, isFree, segments, totals, validateDetails, bookingDays, formatTime } from "./features/booking-logic"
import { filterGallery } from "./features/Gallery"

// A Thursday (open 10 to 21).
const THU = "2026-12-10"

describe("services: running total", () => {
  it("adds price and time of every picked service", () => {
    const t = totals(site, ["cut-signature", "nails-gel", "nails-art"])
    expect(t.price).toBe(85 + 48 + 35)
    expect(t.minutes).toBe(60 + 45 + 30)
  })
  it("is zero for an empty visit", () => {
    expect(totals(site, []).price).toBe(0)
  })
})

describe("booking: stylist and time", () => {
  it("splits a mixed visit into hair first, then nails", () => {
    const parts = segments(site, ["nails-gel", "colour-gloss", "cut-short"])
    expect(parts.map((p) => p.team)).toEqual(["hair", "nails"])
    expect(parts[0].minutes).toBe(75)
  })
  it("only offers stylists who do every picked service", () => {
    expect(eligible(site, { team: "nails", groups: ["nails"] }).map((p) => p.id)).toEqual(["mei", "jo"])
    expect(eligible(site, { team: "hair", groups: ["cut", "colour"] }).every((p) => p.team === "hair")).toBe(true)
  })
  it("never offers a time that runs past closing", () => {
    const slots = daySlots(site, ["colour-balayage"], {}, THU)
    const last = slots[slots.length - 1]
    expect(last.start + 180).toBeLessThanOrEqual(21 * 60)
  })
  it("assigns a free stylist for each part of an 'any' slot", () => {
    const ids = ["cut-signature", "nails-gel"]
    const slot = daySlots(site, ids, {}, THU).find((s) => s.available)!
    expect(slot).toBeDefined()
    const hair = site.team.find((p) => p.id === slot.assignment!.hair)!
    const nails = site.team.find((p) => p.id === slot.assignment!.nails)!
    expect(isFree(site, hair, THU, slot.start, 60)).toBe(true)
    expect(isFree(site, nails, THU, slot.start + 60, 45)).toBe(true)
  })
  it("respects a chosen stylist's day off", () => {
    // Jo is off on Thursdays.
    expect(daySlots(site, ["nails-pedi"], { nails: "jo" }, THU).some((s) => s.available)).toBe(false)
  })
  it("returns the chosen slot in the confirmation", () => {
    const ids = ["nails-chrome"]
    const slot = daySlots(site, ids, { nails: "mei" }, THU).find((s) => s.available)!
    const b = confirmBooking(site, ids, THU, slot, { name: "Tasha R", phone: "718 555 0199", email: "t@example.com", note: "" })
    expect(b.date).toBe(THU)
    expect(b.start).toBe(slot.start)
    expect(b.end).toBe(slot.start + 60)
    expect(b.assignment.nails).toBe("mei")
    expect(b.total).toBe(62)
    expect(b.ref).toMatch(/^PL-\d{4}$/)
  })
  it("marks Mondays closed and hides past times today", () => {
    const days = bookingDays(site, new Date(2026, 11, 7, 15, 0))
    expect(days[0].open).toBe(false)
    const now = new Date(2026, 11, 10, 14, 10)
    const slots = daySlots(site, ["cut-short"], {}, THU, now)
    expect(slots.filter((s) => s.start < 15 * 60 + 10).every((s) => !s.available)).toBe(true)
  })
  it("validates the details form", () => {
    expect(Object.keys(validateDetails({ name: "", phone: "12", email: "x", note: "" }))).toEqual(["name", "phone", "email"])
    expect(validateDetails({ name: "Ana", phone: "(718) 555-0101", email: "ana@example.com", note: "" })).toEqual({})
  })
  it("formats times in 12-hour clock", () => {
    expect(formatTime(14 * 60 + 30)).toBe("2:30 pm")
    expect(formatTime(12 * 60)).toBe("12:00 pm")
  })
})

describe("gallery filter", () => {
  it("shows only nails when nails is picked", () => {
    const nails = filterGallery(site.gallery, "nails")
    expect(nails.length).toBeGreaterThan(0)
    expect(nails.every((i) => i.tag === "nails")).toBe(true)
    expect(filterGallery(site.gallery, "all")).toHaveLength(site.gallery.length)
  })
})
