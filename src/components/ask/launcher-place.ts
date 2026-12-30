// Where the «Ask us» launcher may sit. Pure helpers (tested in launcher-place.test.ts); AskLauncher wires them.

/** What counts as a control the launcher must never cover. */
export const CONTROL = 'a[href],button,input,select,textarea,summary,label,[role="button"],[role="tab"],[role="radio"],[role="checkbox"],[tabindex]:not([tabindex="-1"])'

/** Bottom bars the launcher rises above: `[data-sticky-bottom]` elements, and any fixed/sticky bar at least half the
 *  screen wide found along the bottom edge, that are on screen and within 24px of the bottom. Returns the height to
 *  keep clear of (0 when none). `self` (the launcher) is never a bar. */
export function stickyBottomOffset(doc: Document, viewportHeight: number, self?: Element | null): number {
  const view = doc.defaultView
  const width = view?.innerWidth ?? 0
  const bars = new Set<Element>(doc.querySelectorAll("[data-sticky-bottom]"))
  if (view && typeof doc.elementsFromPoint === "function") {
    for (const f of [0.25, 0.5, 0.75]) {
      for (const el of doc.elementsFromPoint(width * f, viewportHeight - 3)) {
        for (let e: Element | null = el; e && e !== doc.body; e = e.parentElement) {
          if (self && (e === self || self.contains(e))) break
          const pos = view.getComputedStyle(e).position
          if (pos === "fixed" || pos === "sticky") {
            if (e.getBoundingClientRect().width >= width * 0.5) bars.add(e)
            break
          }
        }
      }
    }
  }
  let clear = 0
  for (const el of bars) {
    if (self && (el === self || el.contains(self))) continue
    const r = el.getBoundingClientRect()
    if (r.height === 0 || r.width === 0) continue
    if (r.bottom >= viewportHeight - 24 && r.top < viewportHeight && r.top > viewportHeight * 0.5) clear = Math.max(clear, viewportHeight - r.top)
  }
  return Math.round(clear)
}

/** Points to test around the launcher: its centre, then corners and edge midpoints of its box grown by `margin`
 *  (so a control right against it counts too: a thumb aiming at either one must not hit the other). */
export function probePoints(r: { left: number; top: number; right: number; bottom: number }, margin = 6): [number, number][] {
  const cx = (r.left + r.right) / 2
  const cy = (r.top + r.bottom) / 2
  const [l, t, rr, b] = [r.left - margin, r.top - margin, r.right + margin, r.bottom + margin]
  return [
    [cx, cy],
    [l, t], [cx, t], [rr, t],
    [l, cy], [rr, cy],
    [l, b], [cx, b], [rr, b],
  ]
}

/** Does anything focusable sit under `self` (the launcher) at these points? `stackAt` = document.elementsFromPoint. */
export function coversControl(self: Element, points: [number, number][], stackAt: (x: number, y: number) => Element[]): boolean {
  for (const [x, y] of points) {
    for (const el of stackAt(x, y)) {
      if (el === self || self.contains(el)) continue
      if (el === document.body || el === document.documentElement) break
      if (el.closest(CONTROL)) return true
    }
  }
  return false
}
