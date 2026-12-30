import { afterEach, describe, expect, test, vi } from "vitest"
import { countStart, isCapture } from "./count-start"

describe("CountUp start", () => {
  test("small whole numbers never count (3 clinics, 7 days, 11 dentists)", () => {
    expect(countStart(3, undefined)).toBeNull()
    expect(countStart(7, undefined)).toBeNull()
    expect(countStart(11, undefined)).toBeNull()
  })
  test("a larger figure counts only its last quarter", () => {
    expect(countStart(92, undefined)).toBe(69)
    expect(countStart(1200, undefined)).toBe(900)
    expect(countStart(4.8, undefined, 1)).toBe(3.6)
  })
  test("an explicit from is kept for larger figures; small ones and from === to do not count", () => {
    expect(countStart(240, 200)).toBe(200)
    expect(countStart(12, 1)).toBeNull()
    expect(countStart(40, 40)).toBeNull()
  })
})

describe("captures get the final value", () => {
  afterEach(() => vi.unstubAllGlobals())
  test("an automated browser is a capture", () => {
    vi.stubGlobal("navigator", { ...navigator, webdriver: true })
    expect(isCapture()).toBe(true)
  })
  test("a visible tab in a person's browser is not", () => {
    vi.stubGlobal("navigator", { ...navigator, webdriver: false })
    expect(isCapture()).toBe(false)
  })
})
