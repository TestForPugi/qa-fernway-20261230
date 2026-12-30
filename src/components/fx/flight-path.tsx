// Signature: an object flies along a path as the page scrolls (a plane over a travel page, a paper
// plane for a studio, a bird for a retreat, or the brand mark). The trail draws in behind it.
// Scroll drives it on phones too (no hover needed); tapping the object makes it hop ahead a little.
// Reduced motion: the finished route, still, with the object at its destination.
import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { useScroll, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"
import { useMotionTokens } from "./motion"

export type FlightGlyph = "plane" | "paper-plane" | "bird"

/** Each glyph points RIGHT (+x) and is centred on 0,0, about 48 units wide. */
const GLYPHS: Record<FlightGlyph, ReactNode> = {
  plane: (
    <path d="M24 0c0-2.2-1.8-3-4-3H8L-4-20h-6l5 17h-11l-4-6h-5l2.5 9-2.5 9h5l4-6h11l-5 17h6L8 3h12c2.2 0 4-.8 4-3z" />
  ),
  "paper-plane": (
    <>
      <path d="M24 0-22-18l8 18-8 18z" />
      <path d="M24 0-14 0l-3 10z" opacity="0.55" />
    </>
  ),
  bird: (
    <path d="M22-2c-4-1-7 0-9 2-5-9-15-14-27-12 8 3 13 8 15 14-7-1-14 1-19 6 9-1 17 1 23 6 4 3 10 3 14-1 2-2 2-5 3-7l6-4z" />
  ),
}

/** A gentle S-route across a 1000 x 600 field (start and end inside it). Pass your own `d` for a coastline, a river, a skyline. */
export const DEFAULT_ROUTE = "M40 520 C 220 520, 280 160, 500 220 S 760 460, 950 110"
/** The same journey for a tall phone screen: a 600 x 1000 field, top to bottom. */
export const DEFAULT_ROUTE_PORTRAIT = "M90 70 C 90 300, 520 260, 470 520 S 110 700, 500 930"

function usePortrait(): boolean {
  const q = "(max-aspect-ratio: 4/5)"
  const [portrait, setPortrait] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(q).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(q)
    if (!mq) return
    const on = () => setPortrait(mq.matches)
    on()
    mq.addEventListener?.("change", on)
    return () => mq.removeEventListener?.("change", on)
  }, [])
  return portrait
}

export function FlightPath({
  glyph = "plane",
  mark,
  route,
  routePortrait,
  trail = true,
  className,
  height = "h-[70svh] md:h-[90svh]",
  children,
  label,
  progress,
}: {
  glyph?: FlightGlyph
  /** Your own object instead of a glyph (the brand mark as an SVG <g>, pointing right, ~48 units wide). */
  mark?: ReactNode
  /** SVG path data in a 1000 x 600 box (wide screens). */
  route?: string
  /** SVG path data in a 600 x 1000 box for tall phone screens; without it a custom `route` is fitted whole. */
  routePortrait?: string
  /** Draw the dashed route behind the object. */
  trail?: boolean
  className?: string
  /** Tailwind height classes for the field. */
  height?: string
  /** Content laid over the field (a headline, destinations). */
  children?: ReactNode
  /** What the picture shows, for screen readers ("A plane flies from Lisbon to Kyoto"). */
  label?: string
  /** 0..1 from your own scroll (a pinned section's progress); default: the field's own pass through the screen. */
  progress?: MotionValue<number>
}) {
  const t = useMotionTokens()
  const portrait = usePortrait()
  // Phones get the tall route (or the wide one fitted whole), so start and end stay on screen.
  const tall = portrait && (routePortrait !== undefined || route === undefined)
  const d = tall ? routePortrait ?? DEFAULT_ROUTE_PORTRAIT : route ?? DEFAULT_ROUTE
  const viewBox = tall ? "0 0 600 1000" : "0 0 1000 600"
  const fit = portrait ? "xMidYMid meet" : "xMidYMid slice"
  const id = useId().replace(/:/g, "")
  const host = useRef<HTMLDivElement>(null)
  const path = useRef<SVGPathElement>(null)
  const drawn = useRef<SVGPathElement>(null)
  const object = useRef<SVGGElement>(null)
  const [nudge, setNudge] = useState(0)
  const own = useScroll({ target: host, offset: ["start 0.85", "end 0.25"] }).scrollYProgress
  const scrollYProgress = progress ?? own

  useEffect(() => {
    const p = path.current
    const g = object.current
    if (!p || !g) return
    const length = p.getTotalLength()
    const place = (raw: number) => {
      const v = Math.min(1, Math.max(0, raw))
      const at = p.getPointAtLength(v * length)
      const ahead = p.getPointAtLength(Math.min(length, v * length + 2))
      const behind = p.getPointAtLength(Math.max(0, v * length - 2))
      const deg = (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI
      g.setAttribute("transform", `translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${deg.toFixed(1)})`)
      if (drawn.current) drawn.current.style.strokeDashoffset = String(length * (1 - v))
    }
    if (drawn.current) drawn.current.style.strokeDasharray = `${length} ${length}`
    if (t.reduced) {
      place(1)
      return
    }
    place(scrollYProgress.get() + nudge)
    return scrollYProgress.on("change", (v) => place(v + nudge))
  }, [scrollYProgress, t.reduced, nudge, d])

  return (
    <div ref={host} className={cn("relative w-full overflow-hidden", height, className)}>
      <svg
        viewBox={viewBox}
        preserveAspectRatio={fit}
        className="absolute inset-0 h-full w-full"
        role={label ? "img" : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        <defs>
          <mask id={`fx-route-${id}`}>
            <path ref={drawn} d={d} fill="none" stroke="white" strokeWidth="4" />
          </mask>
        </defs>
        <path ref={path} d={d} fill="none" stroke="none" />
        {trail ? (
          <path
            d={d}
            fill="none"
            stroke="hsl(var(--primary))"
            strokeWidth="2.5"
            strokeDasharray="2 12"
            strokeLinecap="round"
            mask={`url(#fx-route-${id})`}
          />
        ) : null}
        <g
          ref={object}
          fill="hsl(var(--foreground))"
          className="cursor-pointer"
          onClick={() => !t.reduced && setNudge((n) => (n >= 0.12 ? 0 : n + 0.04))}
        >
          <g transform="scale(1.4)">{mark ?? GLYPHS[glyph]}</g>
        </g>
      </svg>
      {children ? <div className="relative z-10 h-full">{children}</div> : null}
    </div>
  )
}
