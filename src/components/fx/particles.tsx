// Canvas 2D fields behind a section (no WebGL, no library). They keep the canvas budget in gpu.ts: start in view after
// first paint, capped pixel ratio, stop off-screen and in a hidden tab, one still frame under reduced motion. Put them in
// a `relative overflow-hidden` parent; content goes above them.
import { useRef } from "react"
import { cn } from "@/lib/utils"
import { useFinePointer, useMotionTokens } from "./motion"
import { cappedDpr, fitCanvas, tokenColor, useCanvasLoop } from "./gpu"

/**
 * A deep field of stars or particles in the text colour: three depth layers drift slowly toward the viewer, twinkle,
 * and lean a little toward the pointer on desktop. `density` scales the count. Reduced motion: one still frame.
 * Phones: fewer stars, no lean.
 */
/**
 * `night` (default): the field paints its own deep night sky (a hint of the brand colour at the top) with
 * white stars, which is where a star field reads; put light text over it. `night={false}`: stars in the
 * foreground colour over the section's own (dark) ground.
 */
export function StarField({ className, density = 1, speed = 1, night = true }: { className?: string; density?: number; speed?: number; night?: boolean }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLCanvasElement>(null)
  const k = speed * (t.personality === "calm" ? 0.5 : t.personality === "bold" ? 1.5 : 1)
  const state = useCanvasLoop(
    ref,
    (canvas) => {
      const ctx = canvas.getContext("2d")
      if (!ctx) return undefined
      let colour = night ? "rgb(255 255 255)" : tokenColor("--foreground")
      const rand = mulberry(7)
      const stars: { x: number; y: number; z: number; s: number; p: number }[] = []
      const spawn = (z: number) => ({ x: rand() * 2 - 1, y: rand() * 2 - 1, z, s: 0.6 + rand() * 0.9, p: rand() * Math.PI * 2 })
      const size = () => {
        fitCanvas(canvas, 2)
        const want = Math.min(700, Math.round(((canvas.clientWidth * canvas.clientHeight) / 2600) * density))
        while (stars.length < want) stars.push(spawn(0.05 + rand() * 0.95))
        stars.length = want
      }
      size()
      const lean = { x: 0, y: 0, tx: 0, ty: 0 }
      const onMove = (e: PointerEvent) => {
        lean.tx = (e.clientX / window.innerWidth) * 2 - 1
        lean.ty = (e.clientY / window.innerHeight) * 2 - 1
      }
      if (fine) window.addEventListener("pointermove", onMove, { passive: true })
      let last = performance.now()
      return {
        theme: () => (colour = night ? "rgb(255 255 255)" : tokenColor("--foreground")),
        frame: (now) => {
          const dt = Math.min(0.05, (now - last) / 1000)
          last = now
          if (fitCanvas(canvas, 2)) size()
          const w = canvas.width
          const h = canvas.height
          const dpr = cappedDpr(2)
          const fov = Math.max(w, h) * 0.55
          lean.x += (lean.tx - lean.x) * Math.min(1, dt * 2.5)
          lean.y += (lean.ty - lean.y) * Math.min(1, dt * 2.5)
          ctx.clearRect(0, 0, w, h)
          ctx.fillStyle = colour
          for (const star of stars) {
            star.z -= dt * 0.018 * k
            if (star.z <= 0.04) Object.assign(star, spawn(1))
            const near = 1 - star.z
            const x = w / 2 + (star.x / star.z) * fov * 0.35 + lean.x * near * 28 * dpr
            const y = h / 2 + (star.y / star.z) * fov * 0.35 + lean.y * near * 18 * dpr
            if (x < -10 || x > w + 10 || y < -10 || y > h + 10) {
              Object.assign(star, spawn(0.6 + rand() * 0.4))
              continue
            }
            const twinkle = 0.65 + 0.35 * Math.sin(now / 900 + star.p)
            ctx.globalAlpha = Math.min(1, Math.pow(near, 1.4) * 1.1 * twinkle)
            ctx.beginPath()
            ctx.arc(x, y, (0.35 + star.s * near * 1.5) * dpr, 0, Math.PI * 2)
            ctx.fill()
          }
          ctx.globalAlpha = 1
        },
        dispose: () => window.removeEventListener("pointermove", onMove),
      }
    },
    { reduced: t.paused, deps: [k, density, fine, night] },
  )
  return (
    <>
      {night ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-20"
          style={{ background: "radial-gradient(90% 60% at 50% 0%, hsl(var(--primary) / 0.28), transparent 70%), radial-gradient(60% 50% at 85% 100%, hsl(var(--accent) / 0.18), transparent 70%), linear-gradient(180deg, #04060d 0%, #0a1022 100%)" }}
        />
      ) : null}
      <canvas
        ref={ref}
        aria-hidden="true"
        className={cn("pointer-events-none absolute inset-0 -z-10 h-full w-full transition-opacity duration-1000", state === "ready" ? "opacity-100" : "opacity-0", className)}
      />
    </>
  )
}

/**
 * A grid of small squares in the primary colour, flickering softly, fading out toward the edges: a quiet tech texture
 * behind a hero or a CTA. `square` and `gap` in px, `maxOpacity` 0..1. Reduced motion: one still frame.
 * Phones: the same grid.
 */
export function FlickerGrid({ className, square = 4, gap = 6, maxOpacity = 0.35, flicker = 0.3 }: { className?: string; square?: number; gap?: number; maxOpacity?: number; flicker?: number }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLCanvasElement>(null)
  const state = useCanvasLoop(
    ref,
    (canvas) => {
      const ctx = canvas.getContext("2d")
      if (!ctx) return undefined
      let colour = tokenColor("--primary")
      const rand = mulberry(11)
      let cols = 0
      let rows = 0
      let cells = new Float32Array(0)
      const size = () => {
        fitCanvas(canvas, 2)
        const dpr = cappedDpr(2)
        const step = (square + gap) * dpr
        cols = Math.ceil(canvas.width / step)
        rows = Math.ceil(canvas.height / step)
        cells = new Float32Array(cols * rows).map(() => rand() * maxOpacity)
      }
      size()
      let last = performance.now()
      const LEVELS = 8
      return {
        theme: () => (colour = tokenColor("--primary")),
        frame: (now) => {
          const dt = Math.min(0.1, (now - last) / 1000)
          last = now
          if (fitCanvas(canvas, 2)) size()
          const dpr = cappedDpr(2)
          const step = (square + gap) * dpr
          const sq = square * dpr
          const chance = flicker * dt
          for (let i = 0; i < cells.length; i++) if (rand() < chance) cells[i] = rand() * maxOpacity
          ctx.clearRect(0, 0, canvas.width, canvas.height)
          ctx.fillStyle = colour
          // One path per opacity level: a few fills per frame instead of one per square.
          for (let level = 1; level <= LEVELS; level++) {
            const lo = ((level - 1) / LEVELS) * maxOpacity
            const hi = (level / LEVELS) * maxOpacity
            ctx.globalAlpha = hi
            ctx.beginPath()
            for (let i = 0; i < cells.length; i++) {
              const v = cells[i]!
              if (v <= lo || v > hi) continue
              ctx.rect((i % cols) * step, Math.floor(i / cols) * step, sq, sq)
            }
            ctx.fill()
          }
          ctx.globalAlpha = 1
        },
        dispose: () => {},
      }
    },
    { reduced: t.paused, deps: [square, gap, maxOpacity, flicker] },
  )
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 -z-10 h-full w-full transition-opacity duration-700 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]",
        state === "ready" ? "opacity-100" : "opacity-0",
        className,
      )}
    />
  )
}

/** A small seeded random: the same field on every load (no flash of a different sky). */
function mulberry(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let r = Math.imul(a ^ (a >>> 15), 1 | a)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}
