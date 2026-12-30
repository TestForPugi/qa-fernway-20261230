// Stats: an odometer. Each digit is a 0-9 column that rolls to its place when the number enters; separators and units
// stay still, tabular figures keep the width from the first frame. Real text for screen readers. Reduced motion: the
// number, still. Phones: the same.
import { useRef } from "react"
import { LazyMotion, domAnimation, m, useInView } from "motion/react"
import { cn } from "@/lib/utils"
import { useMotionTokens } from "./motion"

const DIGITS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]

export function NumberTicker({
  value,
  locale,
  decimals = 0,
  prefix = "",
  suffix = "",
  className,
  delay = 0,
}: {
  value: number
  locale?: string
  decimals?: number
  prefix?: string
  suffix?: string
  className?: string
  delay?: number
}) {
  const t = useMotionTokens()
  const ref = useRef<HTMLSpanElement>(null)
  const seen = useInView(ref, { once: true, margin: "0px 0px -10% 0px" })
  const text = new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value)
  const label = `${prefix}${text}${suffix}`
  if (t.reduced) return <span className={cn("tabular-nums", className)}>{label}</span>
  const chars = Array.from(text)
  let d = 0
  return (
    <LazyMotion features={domAnimation}>
      <span ref={ref} className={cn("inline-flex tabular-nums", className)} style={{ lineHeight: "1.1em" }}>
        <span className="sr-only">{label}</span>
        {prefix ? <span aria-hidden="true">{prefix}</span> : null}
        {chars.map((c, i) => {
          if (c < "0" || c > "9") return <span key={i} aria-hidden="true">{c}</span>
          // The right-most digit settles last, like a real counter.
          const order = d++
          const n = Number(c)
          return (
            <span key={i} aria-hidden="true" className="relative inline-block overflow-hidden" style={{ height: "1.1em", lineHeight: "1.1em" }}>
              <span className="invisible">0</span>
              <m.span
                className="absolute inset-x-0 top-0 flex flex-col"
                initial={{ y: "0%" }}
                animate={{ y: seen ? `${-n * 10}%` : "0%" }}
                transition={{ duration: t.slow * 1.6, ease: t.ease, delay: delay + order * t.stagger * 0.6 }}
              >
                {DIGITS.map((g) => (
                  <span key={g} className="block text-center" style={{ height: "1.1em" }}>
                    {g}
                  </span>
                ))}
              </m.span>
            </span>
          )
        })}
        {suffix ? <span aria-hidden="true">{suffix}</span> : null}
      </span>
    </LazyMotion>
  )
}
