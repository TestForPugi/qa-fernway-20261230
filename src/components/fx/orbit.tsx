// Marks orbit a centre on one to three rings: integrations, partners, a team or the parts of a service
// around the brand. The centre is the site's own mark (its logo image), the satellites are real marks:
// partner logos (`{ src, alt }`) or icons in soft tinted chips (`{ icon, label }`). Never initials in
// circles, never a third-party logo the owner has not given. The rings carry a soft light that travels
// round them; the chips are sized by ring (the outer ones smaller, for depth), lift on hover, and the
// whole system leans a little toward the pointer. `tilt` lays the rings back in 3D.
// Reduced motion: the rings and marks, still. Phones: it scales with its box (sizes are percentages).
import { useRef, type CSSProperties, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useAutoMotion, useFinePointer, useMotionTokens } from "./motion"

export type OrbitItem = { src: string; alt: string } | { icon: ReactNode; label: string }
export type OrbitRing = { items: OrbitItem[]; seconds?: number; reverse?: boolean }

function Chip({ item, size }: { item: OrbitItem; size: number }) {
  const inner = "src" in item ? <img src={item.src} alt={item.alt} className="h-[56%] w-[56%] object-contain" loading="lazy" decoding="async" draggable={false} /> : <span className="grid h-[48%] w-[48%] place-items-center text-primary [&>svg]:h-full [&>svg]:w-full">{item.icon}</span>
  return (
    <div
      title={"src" in item ? item.alt : item.label}
      aria-label={"src" in item ? undefined : item.label}
      role={"src" in item ? undefined : "img"}
      className="fx-orbit-chip grid place-items-center rounded-[30%] border border-border/70 bg-gradient-to-b from-card to-muted/70"
      style={{ width: size, height: size }}
    >
      {inner}
    </div>
  )
}

export function OrbitRings({
  center,
  rings,
  tilt = false,
  className,
  itemSize = 52,
}: {
  /** The site's own mark (an <img> of its logo), shown in a soft glowing disc. */
  center?: ReactNode
  /** Inner ring first; up to three. */
  rings: OrbitRing[]
  tilt?: boolean
  className?: string
  /** Px of an inner-ring chip; outer rings are a little smaller. */
  itemSize?: number
}) {
  useAutoMotion()
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLDivElement>(null)
  const list = rings.slice(0, 3)
  const sizeOf = (r: number) => (list.length === 1 ? 78 : 42 + (r * 50) / Math.max(1, list.length - 1))
  const lean = (e: { clientX: number; clientY: number }) => {
    const el = ref.current
    if (!el || !fine || t.reduced) return
    const b = el.getBoundingClientRect()
    el.style.setProperty("--fx-orbit-ry", `${((e.clientX - b.left) / b.width - 0.5) * 10}deg`)
    el.style.setProperty("--fx-orbit-rx", `${(0.5 - (e.clientY - b.top) / b.height) * 8}deg`)
  }
  const rest = () => {
    ref.current?.style.setProperty("--fx-orbit-ry", "0deg")
    ref.current?.style.setProperty("--fx-orbit-rx", "0deg")
  }
  const plane = tilt ? "rotateX(calc(58deg + var(--fx-orbit-rx, 0deg))) rotateZ(var(--fx-orbit-ry, 0deg))" : "rotateX(var(--fx-orbit-rx, 0deg)) rotateY(var(--fx-orbit-ry, 0deg))"
  return (
    // The clip wrapper: the spinning rings' rotated boxes reach past the circle, and must never widen the page.
    // w-full: in a centred flex column (a hero, a section) a box with only absolute content shrinks to 0 px wide.
    <div className="w-full [overflow-x:clip]">
      <div
        ref={ref}
        onPointerMove={lean}
        onPointerLeave={rest}
        className={cn("fx-orbit relative mx-auto aspect-square w-full max-w-[560px] [perspective:1100px]", className)}
      >
        <div className="absolute inset-0 transition-transform duration-700 ease-out [transform-style:preserve-3d]" style={{ transform: plane }}>
          {/* The rings: a hairline each, and a soft light travelling round it. */}
          <svg viewBox="0 0 100 100" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
            <defs>
              <linearGradient id="fx-orbit-glow" x1="0" x2="1">
                <stop offset="0" stopColor="hsl(var(--primary))" stopOpacity="0" />
                <stop offset="1" stopColor="hsl(var(--primary))" stopOpacity="0.9" />
              </linearGradient>
            </defs>
            {list.map((ring, r) => (
              <g key={r}>
                <circle cx="50" cy="50" r={sizeOf(r) / 2} fill="none" stroke="hsl(var(--border))" strokeWidth="0.25" />
                <circle
                  cx="50"
                  cy="50"
                  r={sizeOf(r) / 2}
                  fill="none"
                  stroke="url(#fx-orbit-glow)"
                  strokeWidth="0.6"
                  strokeLinecap="round"
                  pathLength={100}
                  className="fx-orbit-light"
                  style={{ "--fx-orbit-duration": `${(ring.seconds ?? 34 + r * 16) / 2.5}s`, animationDirection: ring.reverse ? "reverse" : undefined } as CSSProperties}
                />
              </g>
            ))}
          </svg>
          {list.map((ring, r) => {
            const size = sizeOf(r)
            const chip = Math.round(itemSize * (1 - r * 0.14))
            const style = { "--fx-orbit-duration": `${ring.seconds ?? 34 + r * 16}s`, inset: `${(100 - size) / 2}%` } as CSSProperties
            return (
              <div key={r} className="absolute [transform-style:preserve-3d]" style={style}>
                <div className="fx-orbit-spin absolute inset-0 [transform-style:preserve-3d]" data-reverse={ring.reverse || undefined}>
                  {ring.items.map((item, i) => {
                    const angle = (360 / ring.items.length) * i + r * 29
                    return (
                      <div key={i} className="absolute inset-0 [transform-style:preserve-3d]" style={{ transform: `rotate(${angle}deg)` }}>
                        <div className="absolute left-1/2 top-0 [transform-style:preserve-3d]" style={{ transform: `translate(-50%, -50%) rotate(${-angle}deg)` }}>
                          <div className="fx-orbit-counter [transform-style:preserve-3d]" data-reverse={ring.reverse || undefined}>
                            <div style={{ transform: tilt ? "rotateX(calc(-58deg - var(--fx-orbit-rx, 0deg)))" : undefined }}>
                              <Chip item={item} size={chip} />
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
        {center ? (
          <div className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center">
            <div aria-hidden="true" className="absolute h-[180%] w-[180%] rounded-full bg-primary/20 blur-2xl" />
            <div className="relative grid aspect-square w-[clamp(72px,16vw,112px)] place-items-center rounded-[32%] border border-border/70 bg-gradient-to-b from-card to-muted shadow-[0_18px_40px_-18px_hsl(var(--foreground)/0.45)] [&_img]:h-[70%] [&_img]:w-[70%] [&_img]:object-contain">
              {center}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
