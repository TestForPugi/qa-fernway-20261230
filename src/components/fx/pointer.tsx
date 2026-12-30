// Pointer effects (desktop polish). On touch screens and with reduced motion they render the plain
// element: phones get the scroll or tap version, never a hover that cannot happen.
import { useRef, type ReactNode, type PointerEvent as ReactPointerEvent } from "react"
import { LazyMotion, domAnimation, m, useMotionTemplate, useMotionValue, useSpring, useTransform, type MotionStyle } from "motion/react"
import { cn } from "@/lib/utils"
import { useFinePointer, useMotionTokens } from "./motion"

/**
 * A card tilts in 3D toward the pointer, lifts a little and catches a glare that follows the pointer; it springs back on
 * leave. Tilt degrees come from --motion-tilt (0 on calm sites: no tilt, only the glare and the lift). Touch and reduced
 * motion: the plain card.
 */
export function TiltCard({ children, className }: { children: ReactNode; className?: string }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const x = useMotionValue(0.5)
  const y = useMotionValue(0.5)
  const sx = useSpring(x, { stiffness: 180, damping: 18 })
  const sy = useSpring(y, { stiffness: 180, damping: 18 })
  const rotateX = useTransform(sy, [0, 1], [t.tilt, -t.tilt])
  const rotateY = useTransform(sx, [0, 1], [-t.tilt, t.tilt])
  const glowX = useTransform(sx, (v) => `${v * 100}%`)
  const glowY = useTransform(sy, (v) => `${v * 100}%`)
  const hover = useMotionValue(0)
  const glow = useSpring(hover, { stiffness: 160, damping: 22 })
  const scale = useTransform(glow, [0, 1], [1, 1.015])
  // Glare: a bright, small hot spot over a wide soft light; --fx-glare is the light end of the palette in either theme.
  const light = useMotionTemplate`radial-gradient(220px circle at ${glowX} ${glowY}, hsl(var(--fx-glare) / 0.32), transparent 65%), radial-gradient(520px circle at ${glowX} ${glowY}, hsl(var(--fx-glare) / 0.10), transparent 70%)`
  if (!fine || t.reduced) return <div className={className}>{children}</div>
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    x.set((e.clientX - r.left) / r.width)
    y.set((e.clientY - r.top) / r.height)
  }
  return (
    <LazyMotion features={domAnimation}>
      <div style={{ perspective: 900 }}>
        <m.div
          className={cn("relative will-change-transform", className)}
          style={{ rotateX, rotateY, scale, transformStyle: "preserve-3d" }}
          onPointerMove={move}
          onPointerEnter={() => hover.set(1)}
          onPointerLeave={() => {
            x.set(0.5)
            y.set(0.5)
            hover.set(0)
          }}
        >
          {children}
          <m.div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: light, opacity: glow }} />
        </m.div>
      </div>
    </LazyMotion>
  )
}

/**
 * The primary button leans toward the pointer and springs back; the elements inside it (wrap the label in a <span>)
 * counter-move a little, so the label seems to sit deeper than the button. One per page, on the main action.
 */
export function MagneticButton({ children, className, strength = 0.35 }: { children: ReactNode; className?: string; strength?: number }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLSpanElement>(null)
  const x = useSpring(0, { stiffness: 220, damping: 16, bounce: t.bounce })
  const y = useSpring(0, { stiffness: 220, damping: 16, bounce: t.bounce })
  const labelX = useTransform(x, (v) => v * -0.3)
  const labelY = useTransform(y, (v) => v * -0.3)
  const depthX = useMotionTemplate`${labelX}px`
  const depthY = useMotionTemplate`${labelY}px`
  if (!fine || t.reduced) return <span className={cn("inline-flex", className)}>{children}</span>
  return (
    <LazyMotion features={domAnimation}>
      <m.span
        ref={ref}
        className={cn("fx-magnetic inline-flex will-change-transform", className)}
        style={{ x, y, "--fx-mx": depthX, "--fx-my": depthY } as unknown as MotionStyle}
        onPointerMove={(e) => {
          const r = ref.current!.getBoundingClientRect()
          x.set((e.clientX - (r.left + r.width / 2)) * strength)
          y.set((e.clientY - (r.top + r.height / 2)) * strength)
        }}
        onPointerLeave={() => {
          x.set(0)
          y.set(0)
        }}
      >
        {children}
      </m.span>
    </LazyMotion>
  )
}

/** A soft light follows the pointer across a card or a grid. Touch: a still glow in the corner. */
export function Spotlight({ children, className, size = 360 }: { children: ReactNode; className?: string; size?: number }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const x = useMotionValue(-size)
  const y = useMotionValue(-size)
  const bg = useMotionTemplate`radial-gradient(${size}px circle at ${x}px ${y}px, hsl(var(--primary) / 0.14), transparent 70%)`
  if (!fine || t.reduced)
    return (
      <div className={cn("relative", className)} style={{ backgroundImage: "radial-gradient(420px circle at 85% 0%, hsl(var(--primary) / 0.08), transparent 70%)" }}>
        {children}
      </div>
    )
  return (
    <LazyMotion features={domAnimation}>
      <div
        className={cn("relative", className)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          x.set(e.clientX - r.left)
          y.set(e.clientY - r.top)
        }}
        onPointerLeave={() => {
          x.set(-size)
          y.set(-size)
        }}
      >
        <m.div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit]" style={{ background: bg }} />
        <div className="relative">{children}</div>
      </div>
    </LazyMotion>
  )
}
