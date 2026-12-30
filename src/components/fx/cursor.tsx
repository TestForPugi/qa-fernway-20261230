// Desktop delight: a soft ribbon of the primary colour follows the pointer and fades within half a second. One fixed
// canvas over the page that never takes a click; the frame loop runs only while the ribbon is visible and idles when the
// pointer is still. Touch screens and reduced motion: renders nothing. One per site, on playful brands only.
import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"
import { useFinePointer, useMotionTokens } from "./motion"
import { cappedDpr, fitCanvas, tokenColor } from "./gpu"

export function CursorTrail({ className, width = 10, life = 480 }: { className?: string; width?: number; life?: number }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLCanvasElement>(null)
  const on = fine && !t.reduced
  useEffect(() => {
    const canvas = ref.current
    if (!on || !canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    let colour = tokenColor("--primary")
    const points: { x: number; y: number; at: number }[] = []
    let raf = 0
    const frame = (now: number) => {
      raf = 0
      fitCanvas(canvas, 2)
      const dpr = cappedDpr(2)
      while (points.length && now - points[0]!.at > life) points.shift()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      if (points.length < 2) return
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      ctx.strokeStyle = colour
      // Midpoint quadratic segments: a smooth ribbon, thin and faint at the tail, full at the pointer.
      for (let i = 1; i < points.length - 1; i++) {
        const a = points[i - 1]!
        const b = points[i]!
        const c = points[i + 1]!
        const age = 1 - (now - b.at) / life
        ctx.globalAlpha = Math.max(0, age) * 0.55
        ctx.lineWidth = Math.max(0.5, width * age) * dpr
        ctx.beginPath()
        ctx.moveTo(((a.x + b.x) / 2) * dpr, ((a.y + b.y) / 2) * dpr)
        ctx.quadraticCurveTo(b.x * dpr, b.y * dpr, ((b.x + c.x) / 2) * dpr, ((b.y + c.y) / 2) * dpr)
        ctx.stroke()
      }
      ctx.globalAlpha = 1
      raf = requestAnimationFrame(frame)
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return
      points.push({ x: e.clientX, y: e.clientY, at: performance.now() })
      if (points.length > 64) points.shift()
      if (!raf) raf = requestAnimationFrame(frame)
    }
    const mo = new MutationObserver(() => (colour = tokenColor("--primary")))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] })
    window.addEventListener("pointermove", move, { passive: true })
    return () => {
      window.removeEventListener("pointermove", move)
      mo.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [on, width, life])
  if (!on) return null
  // An overlay that draws only while the pointer moves: a host waiting for an effect to draw (the library previews) skips it.
  return <canvas ref={ref} aria-hidden="true" data-fx-overlay="" className={cn("pointer-events-none fixed inset-0 z-50 h-full w-full", className)} />
}
