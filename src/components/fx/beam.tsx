// An integrations diagram's wire: a curved line between two elements inside a container, with a pulse of light that
// travels along it (CSS stroke-dashoffset on a normalised path, no JavaScript per frame). It re-measures on resize.
// Reduced motion: a still, faint line. Phones: the same, if the layout keeps both ends on screen.
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react"
import { cn } from "@/lib/utils"
import { useAutoMotion } from "./motion"

export function AnimatedBeam({
  containerRef,
  fromRef,
  toRef,
  curvature = 0,
  reverse = false,
  duration = 4,
  delay = 0,
  className,
}: {
  containerRef: RefObject<HTMLElement | null>
  fromRef: RefObject<HTMLElement | null>
  toRef: RefObject<HTMLElement | null>
  /** Px the curve bows up (negative) or down (positive). */
  curvature?: number
  reverse?: boolean
  /** Seconds for one pulse. */
  duration?: number
  delay?: number
  className?: string
}) {
  useAutoMotion()
  const id = useId().replace(/:/g, "")
  const [geo, setGeo] = useState<{ d: string; w: number; h: number; x1: number; x2: number } | null>(null)
  useEffect(() => {
    const box = containerRef.current
    const a = fromRef.current
    const b = toRef.current
    if (!box || !a || !b) return
    const measure = () => {
      const c = box.getBoundingClientRect()
      const ra = a.getBoundingClientRect()
      const rb = b.getBoundingClientRect()
      const sx = ra.left - c.left + ra.width / 2
      const sy = ra.top - c.top + ra.height / 2
      const ex = rb.left - c.left + rb.width / 2
      const ey = rb.top - c.top + rb.height / 2
      const cy = (sy + ey) / 2 + curvature
      setGeo({ d: `M ${sx},${sy} Q ${(sx + ex) / 2},${cy} ${ex},${ey}`, w: c.width, h: c.height, x1: sx, x2: ex })
    }
    measure()
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : undefined
    for (const el of [box, a, b]) ro?.observe(el)
    window.addEventListener("resize", measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [containerRef, fromRef, toRef, curvature])
  if (!geo) return null
  return (
    <svg aria-hidden="true" fill="none" width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} className={cn("pointer-events-none absolute left-0 top-0", className)}>
      <defs>
        <linearGradient id={`fx-beam-${id}`} gradientUnits="userSpaceOnUse" x1={reverse ? geo.x2 : geo.x1} y1="0" x2={reverse ? geo.x1 : geo.x2} y2="0">
          <stop offset="0" stopColor="hsl(var(--accent))" />
          <stop offset="1" stopColor="hsl(var(--primary))" />
        </linearGradient>
      </defs>
      {/* The wire: clearly there, in the palette, brighter toward where the light goes. */}
      <path d={geo.d} stroke={`url(#fx-beam-${id})`} strokeOpacity={0.28} strokeWidth={2} strokeLinecap="round" />
      <path
        d={geo.d}
        pathLength={1}
        stroke={`url(#fx-beam-${id})`}
        strokeWidth={3}
        strokeLinecap="round"
        className="fx-beam-pulse"
        data-reverse={reverse || undefined}
        style={{ "--fx-pulse-duration": `${duration}s`, "--fx-pulse-delay": `${delay}s` } as CSSProperties}
      />
    </svg>
  )
}

export interface BeamNode {
  /** A line icon (the site's icon set). Never a third-party logo the owner has not given. */
  icon: ReactNode
  label: string
}

/**
 * A compact hub diagram: the site's mark in the middle, its connections around it, a light travelling
 * each wire (staggered; every other one flows back toward the node), and each node glows softly when
 * its light arrives. Desktop: nodes in two columns either side; phones: a row above and a row below.
 * Reduced motion: the wires, still.
 */
export function BeamHub({ center, nodes, className, duration = 3.2 }: { center: ReactNode; nodes: BeamNode[]; className?: string; duration?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const hub = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const list = nodes.slice(0, 8)
  // One stable ref object per node: the wires measure from them (a new object each render would re-measure forever).
  const refs = useMemo(() => list.map(() => ({ current: null as HTMLDivElement | null })), [list.length])
  const half = Math.ceil(list.length / 2)
  const node = (n: BeamNode, i: number) => {
    const back = i % 2 === 1
    const delay = (i * duration) / list.length
    return (
      <div key={i} className="flex flex-col items-center gap-2">
        <div
          ref={(el) => {
            refs[i]!.current = el
          }}
          className="fx-beam-node grid h-12 w-12 place-items-center rounded-2xl border border-border/70 bg-gradient-to-b from-card to-muted/70 text-primary shadow-[0_10px_24px_-14px_hsl(var(--foreground)/0.45)] [&>svg]:h-5 [&>svg]:w-5 md:h-14 md:w-14 md:[&>svg]:h-6 md:[&>svg]:w-6"
          style={{ "--fx-pulse-duration": `${duration}s`, "--fx-pulse-delay": `${back ? delay : delay + duration * 0.55}s` } as CSSProperties}
        >
          {n.icon}
        </div>
        <span className="text-xs text-muted-foreground">{n.label}</span>
      </div>
    )
  }
  return (
    <div ref={box} className={cn("relative isolate mx-auto grid w-full max-w-2xl grid-rows-[auto_auto_auto] items-center gap-y-10 py-6 md:grid-cols-[1fr_auto_1fr] md:grid-rows-1 md:gap-x-16 md:gap-y-0", className)}>
      <div className="flex justify-center gap-5 md:flex-col md:items-start md:gap-8">{list.slice(0, half).map((n, i) => node(n, i))}</div>
      <div className="relative grid place-items-center">
        <div aria-hidden="true" className="absolute h-36 w-36 rounded-full bg-primary/25 blur-2xl" />
        <div ref={hub} className="relative grid h-20 w-20 place-items-center rounded-[28%] border border-border/70 bg-gradient-to-b from-card to-muted shadow-[0_18px_40px_-18px_hsl(var(--foreground)/0.5)] md:h-24 md:w-24 [&_img]:h-[68%] [&_img]:w-[68%] [&_img]:object-contain">
          {center}
        </div>
      </div>
      <div className="flex justify-center gap-5 md:flex-col md:items-end md:gap-8">{list.slice(half).map((n, i) => node(n, i + half))}</div>
      {ready
        ? list.map((_, i) => {
            return (
              <AnimatedBeam
                key={i}
                containerRef={box}
                fromRef={refs[i]!}
                toRef={hub}
                curvature={((i % 3) - 1) * 26}
                reverse={i % 2 === 1}
                duration={duration}
                delay={(i * duration) / list.length}
                className="-z-10"
              />
            )
          })
        : null}
    </div>
  )
}
