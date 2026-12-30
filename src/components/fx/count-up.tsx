// Stats: a number counts up once when it scrolls into view. The final value holds the width from the
// first frame (tabular figures), so nothing shifts, and the number ALWAYS ends on the final value: it
// is rendered as the final value until the count starts (a screenshot, no JavaScript or a block never
// scrolled to all read the real number), a count already on screen at load starts at once, and an
// interrupted count jumps to the end. Count real things: `to={speakers.length}` from the same data the
// page lists, never a typed number next to a list of a different length (e.g. "5 Speakers" above 8 speaker
// cards). Where it starts is count-start.ts: small whole numbers do not count, a larger one runs only over its
// last quarter, and screenshots/audits, print and reduced motion get the final value (a screenshot taken
// mid-count would otherwise show 2 / 5 / 8 / 70% instead of 3 / 7 / 11 / 92%).
import { useEffect, useRef, useState } from "react"
import { animate, useInView } from "motion/react"
import { cn } from "@/lib/utils"
import { useMotionTokens } from "./motion"
import { countStart, isCapture } from "./count-start"

export function CountUp({
  to,
  from,
  decimals = 0,
  prefix = "",
  suffix = "",
  locale,
  className,
}: {
  to: number
  /** Where the count starts. Leave it out for the sensible default (see count-start.ts). */
  from?: number
  decimals?: number
  prefix?: string
  suffix?: string
  /** The site's language, for the thousands separator. */
  locale?: string
  className?: string
}) {
  const t = useMotionTokens()
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.2 })
  const fmt = (n: number) => `${prefix}${n.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`
  const [value, setValue] = useState(to)
  const started = useRef(false)
  useEffect(() => {
    if (!inView || started.current) return
    started.current = true
    const start = countStart(to, from, decimals)
    if (t.reduced || start === null || isCapture()) return setValue(to)
    setValue(start)
    const controls = animate(start, to, { duration: Math.min(1.2, t.slow * 1.2), ease: t.ease, onUpdate: setValue, onComplete: () => setValue(to) })
    return () => {
      controls.stop()
      setValue(to)
    }
  }, [inView, t.reduced, t.slow, t.ease, from, to, decimals])
  return (
    <span ref={ref} className={cn("relative inline-grid tabular-nums", className)}>
      <span className="invisible col-start-1 row-start-1" aria-hidden="true">{fmt(to)}</span>
      <span className="col-start-1 row-start-1" aria-hidden="true">{fmt(value)}</span>
      <span className="sr-only">{fmt(to)}</span>
    </span>
  )
}
