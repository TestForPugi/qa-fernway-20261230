// «Ask us» launcher: a small button, always there, that loads the panel only when it is opened (or when the
// browser is idle), so it costs nothing on first paint and never covers content. Off unless
// `facts.assistant.enabled`; a template switches it with `features.assistant` in site.config.
// Placement (launcher-place.ts): it rises above any on-screen bottom bar (`[data-sticky-bottom]` or a wide fixed/sticky
// bar found at the bottom edge) plus `--ask-offset` (a
// template's extra clearance), is an icon on phones (<640px), and steps aside (fades, not clickable) while a link,
// button or field scrolls under it, so it never covers a control.
import { lazy, Suspense, useEffect, useRef, useState } from "react"
import type { SiteFacts } from "@/lib/facts"
import { coversControl, probePoints, stickyBottomOffset } from "./launcher-place"

const AskPanel = lazy(() => import("./AskPanel"))

export function AskLauncher({ facts, label = "Ask us" }: { facts: SiteFacts; label?: string }) {
  const [open, setOpen] = useState(false)
  const [wanted, setWanted] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const [lift, setLift] = useState(0)
  const [aside, setAside] = useState(false)

  useEffect(() => {
    if (open || typeof document.elementsFromPoint !== "function") return
    let frame = 0
    let last = -1
    let settle = 0
    const place = () => {
      frame = 0
      const b = button.current
      if (!b) return
      const next = stickyBottomOffset(document, window.innerHeight, b)
      setLift(next)
      // It moved: check again where it lands (after its 200ms slide).
      if (next !== last && last !== -1) settle = window.setTimeout(schedule, 260)
      last = next
      // Measured where it sits now (visibility does not change its box); elementsFromPoint skips it while aside.
      setAside(coversControl(b, probePoints(b.getBoundingClientRect()), (x, y) => document.elementsFromPoint(x, y)))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(place)
    }
    const t = window.setTimeout(place, 400)
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      window.clearTimeout(t)
      window.clearTimeout(settle)
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
    }
  }, [open])

  useEffect(() => {
    // Warm the chunk when the page is idle, after the first paint.
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number }
    const id = w.requestIdleCallback ? w.requestIdleCallback(() => setWanted(true)) : window.setTimeout(() => setWanted(true), 2500)
    return () => window.clearTimeout(id as number)
  }, [])

  if (!facts.assistant?.enabled) return null
  const close = () => {
    setOpen(false)
    button.current?.focus()
  }
  return (
    <>
      {!open && (
        <button
          ref={button}
          type="button"
          onClick={() => {
            setWanted(true)
            setOpen(true)
          }}
          aria-haspopup="dialog"
          aria-label={label}
          data-ask-launcher
          data-aside={aside || undefined}
          style={{ bottom: `calc(1rem + var(--ask-offset, 0px) + ${lift}px)` }}
          className={`fixed right-4 z-40 inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--primary))] p-2.5 text-sm font-medium text-[hsl(var(--primary-foreground))] shadow-lg transition-[transform,opacity,bottom] duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--ring))] motion-safe:hover:-translate-y-0.5 sm:px-4 print:hidden ${aside ? "pointer-events-none invisible opacity-0 focus-visible:visible focus-visible:pointer-events-auto focus-visible:opacity-100" : ""}`}
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
          </svg>
          <span className="hidden sm:inline">{label}</span>
        </button>
      )}
      {wanted && (
        <Suspense fallback={null}>
          <AskPanel facts={facts} open={open} onClose={close} title={label} />
        </Suspense>
      )}
    </>
  )
}
