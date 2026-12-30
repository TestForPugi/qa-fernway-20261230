// Small shared pieces for the second wave of effects: whether a block is on screen (loops run only while it is), a
// seeded random (the same composition on every load) and a clamp. No motion, no package.
import { useEffect, useState, type RefObject } from "react"

/**
 * True while any part of the element is on screen (or within `margin` of it); loops pause otherwise.
 * True at once where there is no IntersectionObserver.
 */
export function useOnScreen(ref: RefObject<Element | null>, margin = "160px 0px"): boolean {
  const [on, setOn] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (typeof IntersectionObserver === "undefined") return setOn(true)
    const io = new IntersectionObserver((entries) => setOn(entries.some((e) => e.isIntersecting)), { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, margin])
  return on
}

/** A small deterministic random in 0..1 (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v))
