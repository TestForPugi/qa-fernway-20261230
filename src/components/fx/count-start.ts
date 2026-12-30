// Where a CountUp starts, and whether it counts at all. A count is decoration: it must never show a number that reads
// as a fact and is wrong. So small whole numbers (3 clinics, 7 days, 11 dentists) never count, a larger figure only
// runs over its last quarter (92% counts from 69%, not from 0), and a capture (automated browser, hidden or printed
// page) and reduced motion always get the final value.

/** Whole numbers below this are shown as they are: counting 0 → 3 says nothing and a mid-count «2» is a lie. */
export const MIN_COUNTED = 20
/** A default count covers only the last part of the way. */
export const COUNT_SHARE = 0.25

/** The value a count starts from, or null when the number should not count. Small whole numbers never count; for
 *  the rest an explicit `from` is the caller's choice and is kept. */
export function countStart(to: number, from: number | undefined, decimals = 0): number | null {
  if (decimals === 0 && Math.abs(to) < MIN_COUNTED) return null
  if (from !== undefined) return from === to ? null : from
  const f = 10 ** decimals
  const start = Math.round((to - to * COUNT_SHARE) * f) / f
  return start === to ? null : start
}

/** A browser that is capturing rather than watching: automation (screenshots, audits), a hidden tab, print. */
export function isCapture(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return true
  if (typeof navigator !== "undefined" && navigator.webdriver) return true
  if (document.visibilityState === "hidden") return true
  return typeof window.matchMedia === "function" && window.matchMedia("print").matches
}
