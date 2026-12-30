// Canvas 2D fields, second wave: a dot-matrix wave, drifting contour lines, soft out-of-focus particles and a halftone
// picture. No WebGL and no library. They keep the canvas budget in gpu.ts: they start when scrolled into view after
// first paint, cap the pixel ratio (1 on phones), stop off-screen and in a hidden tab, and draw one still frame under
// reduced motion. Put them in a `relative overflow-hidden` parent; the content goes above them.
import { useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { useFinePointer, useMotionTokens } from "./motion"
import { cappedDpr, fitCanvas, tokenColor, tokenRgb, useCanvasLoop } from "./gpu"
import { seeded } from "./live"
import { FxMissing, FxPhotoProbe, photoMark, useFxPhoto } from "./photo"

const pace = (p: string) => (p === "calm" ? 0.55 : p === "bold" ? 1.45 : 1)

/** Pointer position over a canvas in its backing pixels (desktop only), eased; -1e4 when away. */
function pointerTracker(canvas: HTMLCanvasElement, fine: boolean) {
  const p = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4 }
  const onMove = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    const dpr = cappedDpr(2)
    const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    p.tx = inside ? (e.clientX - r.left) * dpr : -1e4
    p.ty = inside ? (e.clientY - r.top) * dpr : -1e4
    if (p.x < -1e3) {
      p.x = p.tx
      p.y = p.ty
    }
  }
  if (fine) window.addEventListener("pointermove", onMove, { passive: true })
  return {
    p,
    ease: (k = 0.12) => {
      if (p.tx < -1e3) {
        p.x = p.tx
        p.y = p.ty
        return
      }
      p.x += (p.tx - p.x) * k
      p.y += (p.ty - p.y) * k
    },
    dispose: () => window.removeEventListener("pointermove", onMove),
  }
}

/**
 * A grid of dots in the brand colour that swells in slow waves across the section; on desktop the dots ripple up
 * around the pointer. A tech, audio or data feel behind a hero or CTA. `gap` is the dot spacing in px. Reduced
 * motion: one still frame of the wave. Phones: the same grid, no ripple.
 */
export function DotWave({ className, gap = 22, speed = 1 }: { className?: string; gap?: number; speed?: number }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLCanvasElement>(null)
  const k = speed * pace(t.personality)
  const state = useCanvasLoop(
    ref,
    (canvas) => {
      const ctx = canvas.getContext("2d")
      if (!ctx) return undefined
      let ink = tokenColor("--primary")
      let base = tokenColor("--foreground", 0.34)
      const ptr = pointerTracker(canvas, fine)
      return {
        theme: () => {
          ink = tokenColor("--primary")
          base = tokenColor("--foreground", 0.34)
        },
        frame: (now) => {
          fitCanvas(canvas, 2)
          const dpr = cappedDpr(2)
          const w = canvas.width
          const h = canvas.height
          const g = gap * dpr
          const time = (now / 1000) * k
          ptr.ease()
          ctx.clearRect(0, 0, w, h)
          const ox = w * (0.5 + 0.35 * Math.sin(time * 0.13))
          const oy = h * 1.1
          for (let y = g / 2; y < h; y += g) {
            for (let x = g / 2; x < w; x += g) {
              const d = Math.hypot(x - ox, y - oy) / dpr
              let v = Math.sin(d * 0.022 - time * 1.6) * 0.5 + 0.5
              v *= 0.55 + 0.45 * (Math.sin(x / dpr / 140 + time * 0.4) * 0.5 + 0.5)
              const pd = Math.hypot(x - ptr.p.x, y - ptr.p.y) / dpr
              if (pd < 220) v = Math.min(1, v + (1 - pd / 220) * (0.6 + 0.4 * Math.sin(pd * 0.08 - time * 6)))
              const ex = Math.min(x, w - x) / (w * 0.18)
              const ey = Math.min(y, h - y) / (h * 0.18)
              const edge = Math.min(1, ex, ey)
              if (edge <= 0.02) continue
              const r = (0.9 + v * 3.1) * dpr
              ctx.globalAlpha = edge * (0.3 + v * 0.7)
              ctx.fillStyle = v > 0.55 ? ink : base
              ctx.beginPath()
              ctx.arc(x, y, r, 0, Math.PI * 2)
              ctx.fill()
            }
          }
          ctx.globalAlpha = 1
        },
        dispose: ptr.dispose,
      }
    },
    { reduced: t.paused, deps: [k, gap, fine] },
  )
  return <canvas ref={ref} aria-hidden="true" className={cn("pointer-events-none absolute inset-0 -z-10 h-full w-full transition-opacity duration-1000", state === "ready" ? "opacity-100" : "opacity-0", className)} />
}

/**
 * Contour lines, like a topographic map, that slowly shift and breathe; one line in four is in the brand colour.
 * Outdoor, architecture, coffee, wine, a calm premium texture behind a section. `density`: lines (6-14). Reduced
 * motion: one still map. Phones: coarser grid, the same look.
 */
export function TopoLines({ className, density = 10, speed = 1 }: { className?: string; density?: number; speed?: number }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLCanvasElement>(null)
  const k = speed * pace(t.personality)
  const state = useCanvasLoop(
    ref,
    (canvas) => {
      const ctx = canvas.getContext("2d")
      if (!ctx) return undefined
      let ink = tokenColor("--foreground", 0.3)
      let accent = tokenColor("--primary", 0.85)
      let vals = new Float32Array(0)
      let last = -1
      const field = (x: number, y: number, s: number) =>
        Math.sin(x * 2.1 + Math.sin(y * 1.7 + s * 0.6) * 1.6 + s * 0.2) * 0.55 +
        Math.cos(y * 2.6 - Math.sin(x * 1.3 - s * 0.45) * 1.8) * 0.45 +
        Math.sin((x + y) * 3.4 + s * 0.3) * 0.18
      return {
        theme: () => {
          ink = tokenColor("--foreground", 0.3)
          accent = tokenColor("--primary", 0.85)
        },
        frame: (now, redraw) => {
          // 30 frames a second is plenty for lines this slow.
          if (!redraw && last >= 0 && now - last < 32) return
          last = now
          fitCanvas(canvas, 2)
          const dpr = cappedDpr(2)
          const w = canvas.width
          const h = canvas.height
          const cell = (canvas.clientWidth < 640 ? 18 : 13) * dpr
          const cols = Math.ceil(w / cell) + 1
          const rows = Math.ceil(h / cell) + 1
          if (vals.length !== cols * rows) vals = new Float32Array(cols * rows)
          const s = (now / 1000) * 0.22 * k
          const scale = 1 / (520 * dpr)
          for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) vals[j * cols + i] = field(i * cell * scale, j * cell * scale, s)
          ctx.clearRect(0, 0, w, h)
          ctx.lineJoin = "round"
          const levels = Math.max(4, Math.min(16, density))
          for (let l = 0; l < levels; l++) {
            const iso = -1 + ((l + 0.5) / levels) * 2
            const strong = l % 4 === 2
            ctx.strokeStyle = strong ? accent : ink
            ctx.lineWidth = (strong ? 2 : 1.2) * dpr
            ctx.beginPath()
            for (let j = 0; j < rows - 1; j++) {
              for (let i = 0; i < cols - 1; i++) {
                const a = vals[j * cols + i]!
                const b = vals[j * cols + i + 1]!
                const c = vals[(j + 1) * cols + i + 1]!
                const d = vals[(j + 1) * cols + i]!
                const code = (a > iso ? 8 : 0) | (b > iso ? 4 : 0) | (c > iso ? 2 : 0) | (d > iso ? 1 : 0)
                if (code === 0 || code === 15) continue
                const x = i * cell
                const y = j * cell
                const lerp = (p: number, q: number) => (iso - p) / (q - p || 1e-6)
                const top: [number, number] = [x + lerp(a, b) * cell, y]
                const right: [number, number] = [x + cell, y + lerp(b, c) * cell]
                const bottom: [number, number] = [x + lerp(d, c) * cell, y + cell]
                const left: [number, number] = [x, y + lerp(a, d) * cell]
                const seg = (p: [number, number], q: [number, number]) => {
                  ctx.moveTo(p[0], p[1])
                  ctx.lineTo(q[0], q[1])
                }
                switch (code) {
                  case 1: case 14: seg(left, bottom); break
                  case 2: case 13: seg(bottom, right); break
                  case 3: case 12: seg(left, right); break
                  case 4: case 11: seg(top, right); break
                  case 5: seg(left, top); seg(bottom, right); break
                  case 6: case 9: seg(top, bottom); break
                  case 7: case 8: seg(left, top); break
                  case 10: seg(left, bottom); seg(top, right); break
                }
              }
            }
            ctx.stroke()
          }
        },
        dispose: () => {},
      }
    },
    { reduced: t.paused, deps: [k, density] },
  )
  return <canvas ref={ref} aria-hidden="true" className={cn("pointer-events-none absolute inset-0 -z-10 h-full w-full transition-opacity duration-1000", state === "ready" ? "opacity-100" : "opacity-0", className)} />
}

/**
 * Soft, out-of-focus discs of light in the palette drift slowly upward, the nearer ones larger and faster; on desktop
 * they lean away from the pointer. Beauty, wellness, a wedding, an evening event. `count` is capped (at most 60, 24 on
 * phones). Reduced motion: one still frame. Phones: fewer discs, no lean.
 */
export function SoftParticles({ className, count = 36, speed = 1 }: { className?: string; count?: number; speed?: number }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLCanvasElement>(null)
  const k = speed * pace(t.personality)
  const state = useCanvasLoop(
    ref,
    (canvas) => {
      const ctx = canvas.getContext("2d")
      if (!ctx) return undefined
      const sprite = (rgb: [number, number, number]) => {
        const s = document.createElement("canvas")
        s.width = s.height = 96
        const c = s.getContext("2d")!
        const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
        const col = rgb.map((v) => Math.round(v * 255)).join(",")
        g.addColorStop(0, `rgba(${col},0.95)`)
        g.addColorStop(0.55, `rgba(${col},0.45)`)
        g.addColorStop(1, `rgba(${col},0)`)
        c.fillStyle = g
        c.fillRect(0, 0, 96, 96)
        return s
      }
      let sprites = [sprite(tokenRgb("--primary")), sprite(tokenRgb("--accent")), sprite(tokenRgb("--secondary"))]
      const rand = seeded(17)
      const max = Math.min(60, canvas.clientWidth < 640 ? 24 : 60, Math.max(4, count))
      const parts = Array.from({ length: max }, () => ({ x: rand(), y: rand(), z: 0.2 + rand() * 0.8, c: Math.floor(rand() * 3), p: rand() * Math.PI * 2, a: 0.25 + rand() * 0.45 }))
      const ptr = pointerTracker(canvas, fine)
      let last = performance.now()
      return {
        theme: () => (sprites = [sprite(tokenRgb("--primary")), sprite(tokenRgb("--accent")), sprite(tokenRgb("--secondary"))]),
        frame: (now) => {
          const dt = Math.min(0.05, (now - last) / 1000)
          last = now
          fitCanvas(canvas, 2)
          const dpr = cappedDpr(2)
          const w = canvas.width
          const h = canvas.height
          ptr.ease(0.06)
          ctx.clearRect(0, 0, w, h)
          for (const q of parts) {
            q.y -= dt * 0.018 * k * (0.4 + q.z)
            if (q.y < -0.15) {
              q.y = 1.15
              q.x = rand()
            }
            const sway = Math.sin(now / 1000 * 0.4 * k + q.p) * 0.02
            let x = (q.x + sway) * w
            let y = q.y * h
            if (ptr.p.x > -1e3) {
              const dx = x - ptr.p.x
              const dy = y - ptr.p.y
              const d = Math.hypot(dx, dy) || 1
              const push = Math.max(0, 1 - d / (260 * dpr)) * 40 * dpr * q.z
              x += (dx / d) * push
              y += (dy / d) * push
            }
            const r = (10 + q.z * q.z * 70) * dpr
            ctx.globalAlpha = q.a * (0.55 + 0.45 * Math.sin(now / 1000 * 0.7 + q.p * 3) ** 2)
            ctx.drawImage(sprites[q.c]!, x - r, y - r, r * 2, r * 2)
          }
          ctx.globalAlpha = 1
        },
        dispose: ptr.dispose,
      }
    },
    { reduced: t.paused, deps: [k, count, fine] },
  )
  return <canvas ref={ref} aria-hidden="true" className={cn("pointer-events-none absolute inset-0 -z-10 h-full w-full transition-opacity duration-1000", state === "ready" ? "opacity-100" : "opacity-0", className)} />
}

/**
 * A photo redrawn as a print halftone: dots whose size follows the picture's light, breathing in a slow wave; on
 * desktop a lens swells the dots under the pointer. An editorial, a record label, a gallery, a bold portrait. `src`
 * must be same-origin (or served with CORS); otherwise the plain photo shows. `tone`: "ink" (the text colour) or
 * "brand" (the primary). Reduced motion: one still halftone. Phones: larger cells, no lens. `slot`: the Pugi slot of the
 * photo; with no photo (or a file that fails) only the hidden marker is left.
 */
export function Halftone({ src, slot, alt, className, cell = 9, tone = "ink" }: { src?: string; slot?: string; alt: string; className?: string; cell?: number; tone?: "ink" | "brand" }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLCanvasElement>(null)
  const [broken, setBroken] = useState(false)
  const photo = useFxPhoto(src)
  const state = useCanvasLoop(
    ref,
    (canvas) => {
      const ctx = canvas.getContext("2d")
      if (!ctx || !src) return undefined
      let lum: Float32Array | undefined
      let cols = 0
      let rows = 0
      let step = 0
      let colour = tokenColor(tone === "brand" ? "--primary" : "--foreground")
      const darkGround = () => {
        const [r, g, b] = tokenRgb("--background")
        return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5
      }
      let dark = darkGround()
      const img = new Image()
      img.crossOrigin = "anonymous"
      img.decoding = "async"
      const sample = () => {
        if (!img.naturalWidth) return
        fitCanvas(canvas, 2)
        const dpr = cappedDpr(2)
        step = Math.max(4, (canvas.clientWidth < 640 ? cell * 1.25 : cell) * dpr)
        cols = Math.ceil(canvas.width / step)
        rows = Math.ceil(canvas.height / step)
        const off = document.createElement("canvas")
        off.width = cols
        off.height = rows
        const o = off.getContext("2d", { willReadFrequently: true })
        if (!o) return
        // object-fit: cover
        const s = Math.max(cols / img.naturalWidth, rows / img.naturalHeight)
        const dw = img.naturalWidth * s
        const dh = img.naturalHeight * s
        o.drawImage(img, (cols - dw) / 2, (rows - dh) / 2, dw, dh)
        try {
          const data = o.getImageData(0, 0, cols, rows).data
          lum = new Float32Array(cols * rows)
          for (let i = 0; i < cols * rows; i++) lum[i] = (0.2126 * data[i * 4]! + 0.7152 * data[i * 4 + 1]! + 0.0722 * data[i * 4 + 2]!) / 255
        } catch {
          setBroken(true)
        }
      }
      const ptr = pointerTracker(canvas, fine)
      let last = -1
      const draw = (now: number, redraw?: boolean) => {
        // 30 frames a second: the dots breathe slowly.
        if (!redraw && last >= 0 && now - last < 32) return
        last = now
        if (fitCanvas(canvas, 2) || !lum) sample()
        if (!lum) return
        ptr.ease(0.15)
        const time = now / 1000
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.fillStyle = colour
        ctx.beginPath()
        const lens = 160 * cappedDpr(2)
        for (let j = 0; j < rows; j++) {
          for (let i = 0; i < cols; i++) {
            const v = lum[j * cols + i]!
            const ink = dark ? v : 1 - v
            const x = i * step + step / 2
            const y = j * step + step / 2
            const wave = 1 + 0.14 * Math.sin(time * 1.3 - (x + y) / (step * 9))
            let r = Math.pow(ink, 0.85) * step * 0.62 * wave
            const pd = Math.hypot(x - ptr.p.x, y - ptr.p.y)
            if (pd < lens) r *= 1 + (1 - pd / lens) * 0.7
            if (r < 0.35) continue
            ctx.moveTo(x + r, y)
            ctx.arc(x, y, Math.min(r, step * 0.72), 0, Math.PI * 2)
          }
        }
        ctx.fill()
      }
      img.onload = () => {
        last = -1
        draw(performance.now())
      }
      img.onerror = () => setBroken(true)
      img.src = src
      return {
        theme: () => {
          colour = tokenColor(tone === "brand" ? "--primary" : "--foreground")
          dark = darkGround()
        },
        frame: draw,
        dispose: ptr.dispose,
      }
    },
    { reduced: t.paused, deps: [src, cell, tone, fine] },
  )
  if (!photo.shown) return <FxMissing slot={slot} src={src} />
  // Not readable as pixels (cross-origin without CORS): the plain photo.
  if (broken) return <img src={src} {...photoMark(slot)} onError={photo.failed} alt={alt} className={cn("h-full w-full object-cover", className)} />
  return (
    <>
      <canvas ref={ref} role="img" aria-label={alt} className={cn("block h-full w-full transition-opacity duration-700", state === "ready" ? "opacity-100" : "opacity-0", className)} />
      <FxPhotoProbe slot={slot} src={src} onError={photo.failed} />
    </>
  )
}
