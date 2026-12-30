// CSS-only polish (no JavaScript cost): they read the motion tokens in src/motion.css.
// Classes for your own elements: `fx-underline` (link underline draws in from the left and leaves to the right),
// `fx-lift` (hover lift with a deepening shadow), `fx-sheen` (a light sweeps across on hover).
import type { CSSProperties, ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useAutoMotion } from "./motion"

/**
 * An endless row (logos, quotes). Pauses on hover and focus; reduced motion: a still, wrapped row; after the intro it holds where it is. `reverse` runs it the
 * other way, `vertical` makes it a column (give it a height), `gap` is the space between items in px, `fade` the soft
 * edge mask. Phones: the same row, swipe-free.
 */
export function Marquee({
  children,
  className,
  seconds = 40,
  label,
  reverse = false,
  vertical = false,
  gap = 48,
  fade = true,
}: {
  children: ReactNode
  className?: string
  seconds?: number
  label: string
  reverse?: boolean
  vertical?: boolean
  gap?: number
  fade?: boolean
}) {
  useAutoMotion()
  const group = cn("flex shrink-0 items-center", vertical && "flex-col")
  const space: CSSProperties = vertical ? { gap, paddingBottom: gap } : { gap, paddingRight: gap }
  return (
    <div
      className={cn("fx-marquee overflow-hidden", fade && (vertical ? "fx-fade-y" : "fx-fade-x"), className)}
      role="region"
      aria-label={label}
      data-reverse={reverse || undefined}
      data-vertical={vertical || undefined}
      style={{ "--fx-marquee-duration": `${seconds}s` } as CSSProperties}
    >
      <div className="fx-marquee-track">
        <div className={group} style={space}>{children}</div>
        <div className={group} style={space} aria-hidden="true">{children}</div>
      </div>
    </div>
  )
}

/**
 * A light runs around the border: one highlighted plan or card, never a whole grid. `duration` is one lap in seconds,
 * `width` the ring in px. Reduced motion: a still primary border.
 */
export function BorderBeam({ children, className, duration, width }: { children: ReactNode; className?: string; duration?: number; width?: number }) {
  useAutoMotion()
  const style = {
    ...(duration ? { "--fx-beam-duration": `${duration}s` } : {}),
    ...(width ? { "--fx-beam-width": `${width}px` } : {}),
  } as CSSProperties
  return (
    <div className={cn("fx-beam rounded-2xl bg-card", className)} style={style}>
      {children}
    </div>
  )
}

/**
 * Slow soft colour fields from the palette behind a hero or a CTA band (radial gradients moved by transform only, no
 * blur filter). Put it in a `relative overflow-hidden` parent. Reduced motion: the same fields, still.
 */
export function AuroraBackdrop({ className }: { className?: string }) {
  useAutoMotion()
  return (
    <div aria-hidden="true" className={cn("fx-aurora pointer-events-none absolute inset-0 -z-10 overflow-hidden", className)}>
      <span style={{ left: "-20%", top: "-35%", width: "75%", height: "95%", background: "radial-gradient(closest-side, hsl(var(--primary) / 0.42), hsl(var(--primary) / 0.12) 55%, transparent)" }} />
      <span style={{ right: "-25%", top: "-5%", width: "70%", height: "90%", background: "radial-gradient(closest-side, hsl(var(--accent) / 0.75), hsl(var(--accent) / 0.2) 55%, transparent)" }} />
      <span style={{ left: "10%", bottom: "-45%", width: "70%", height: "85%", background: "radial-gradient(closest-side, hsl(var(--primary) / 0.28), hsl(var(--primary) / 0.08) 55%, transparent)" }} />
    </div>
  )
}

/** Film grain over a section (texture, no motion). Parent: `relative`. `opacity` 0..1 overrides the theme's default. */
export function Grain({ className, opacity }: { className?: string; opacity?: number }) {
  return <div aria-hidden="true" className={cn("fx-grain", className)} style={opacity === undefined ? undefined : { opacity }} />
}
