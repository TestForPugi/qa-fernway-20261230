// Signature: a slow, living colour field behind the hero, drawn by one small WebGL shader in the
// site's own palette (--primary, --accent, --background). No library. The budget it keeps:
// created only when it scrolls into view and after first paint; pixel ratio capped; the loop stops
// off-screen and in a hidden tab; reduced motion draws one still frame; no WebGL, a device that asks
// to save data or a weak one (< 4 GB, < 4 cores) gets the same palette as a CSS gradient.
import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"
import { useAutoMotion, useMotionTokens } from "./motion"
import { glContext, signalDrawn } from "./gpu"

const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"
const FRAG = `precision mediump float;
uniform vec2 r;uniform float t;uniform vec3 a;uniform vec3 b;uniform vec3 c;uniform float k;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,w=.5;for(int i=0;i<4;i++){v+=w*n(p);p*=2.02;w*=.5;}return v;}
void main(){vec2 uv=gl_FragCoord.xy/r;vec2 q=uv*vec2(r.x/r.y,1.)*1.6;float s=t*.045*k;
float f1=fbm(q+vec2(s,-s*.7));float f2=fbm(q*1.3+f1*1.4-vec2(s*.6,s));
vec3 col=mix(c,a,smoothstep(.25,.8,f1));col=mix(col,b,smoothstep(.35,.9,f2)*.85);
col+=(h(gl_FragCoord.xy+t)-.5)*.025;gl_FragColor=vec4(col,1.);}`

function hslVar(name: string): [number, number, number] {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  const m = /^(-?[\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/.exec(raw)
  if (!m) return [0.5, 0.5, 0.5]
  const h = Number(m[1]) / 360
  const s = Number(m[2]) / 100
  const l = Number(m[3]) / 100
  const f = (n: number) => {
    const k = (n + h * 12) % 12
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [f(0), f(8), f(4)]
}

function capable(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  if (nav.connection?.saveData) return false
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return false
  if (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency < 4) return false
  return "IntersectionObserver" in window
}

export function ShaderGradient({ className, speed = 1 }: { className?: string; speed?: number }) {
  useAutoMotion()
  const t = useMotionTokens()
  const ref = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<"idle" | "ready" | "fallback">("idle")
  const calmFactor = t.personality === "calm" ? 0.5 : t.personality === "bold" ? 1.6 : 1
  // The WebGL context belongs to the canvas, not to one run of the effect: a change of reduced
  // motion, speed or personality re-runs the effect on the same canvas and must find a live
  // context. So a run frees only its own program, shaders and buffer; the context is released once,
  // when the canvas leaves the page.
  const glRef = useRef<WebGLRenderingContext | null>(null)
  // Settling after the intro stops the loop on the frame it shows (no new run, no jump); read live by the run.
  const stillRef = useRef(t.paused)
  stillRef.current = t.paused
  useEffect(
    () => () => {
      glRef.current?.getExtension("WEBGL_lose_context")?.loseContext()
      glRef.current = null
    },
    [],
  )
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    if (!capable()) {
      setState("fallback")
      return
    }
    let stop: (() => void) | undefined
    let visible = false
    let disposed = false
    let pending: (() => void) | undefined
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting)
      if (!visible || stop || pending) return
      const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
      const go = () => {
        pending = undefined
        if (disposed || stop) return
        const s = start(canvas, () => visible, () => stillRef.current, speed * calmFactor, (gl) => (glRef.current = gl))
        stop = s ?? (() => {})
        setState(s ? "ready" : "fallback")
        if (s) requestAnimationFrame(() => requestAnimationFrame(() => !disposed && signalDrawn(canvas)))
      }
      if (w.requestIdleCallback) {
        const id = w.requestIdleCallback(go, { timeout: 600 })
        pending = () => w.cancelIdleCallback?.(id)
      } else {
        const id = window.setTimeout(go, 120)
        pending = () => window.clearTimeout(id)
      }
    })
    io.observe(canvas)
    return () => {
      disposed = true
      io.disconnect()
      pending?.()
      stop?.()
    }
  }, [speed, calmFactor])
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={cn("absolute inset-0 -z-10 h-full w-full transition-opacity duration-700", state === "idle" ? "opacity-0" : "opacity-100", className)}
      style={{ background: "radial-gradient(120% 90% at 20% 10%, hsl(var(--primary) / 0.55), transparent 60%), radial-gradient(90% 80% at 90% 80%, hsl(var(--accent)), transparent 65%), hsl(var(--background))" }}
    />
  )
}

function start(
  canvas: HTMLCanvasElement,
  isVisible: () => boolean,
  isStill: () => boolean,
  speed: number,
  onContext: (gl: WebGLRenderingContext) => void,
): (() => void) | undefined {
  const gl = glContext(canvas, { antialias: false, alpha: false, powerPreference: "low-power" })
  if (!gl || gl.isContextLost()) return undefined
  onContext(gl)
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)
    if (!s) return null
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s
    gl.deleteShader(s)
    return null
  }
  const v = sh(gl.VERTEX_SHADER, VERT)
  const f = sh(gl.FRAGMENT_SHADER, FRAG)
  const prog = gl.createProgram()
  const free = () => {
    if (prog) gl.deleteProgram(prog)
    if (v) gl.deleteShader(v)
    if (f) gl.deleteShader(f)
  }
  if (!v || !f || !prog) {
    free()
    return undefined
  }
  gl.attachShader(prog, v)
  gl.attachShader(prog, f)
  gl.linkProgram(prog)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    free()
    return undefined
  }
  gl.useProgram(prog)
  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, "p")
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
  const u = (n: string) => gl.getUniformLocation(prog, n)
  const colours = () => {
    gl.uniform3fv(u("a"), hslVar("--primary"))
    gl.uniform3fv(u("b"), hslVar("--accent"))
    gl.uniform3fv(u("c"), hslVar("--background"))
  }
  colours()
  gl.uniform1f(u("k"), speed)
  // A theme change while still redraws the same moment, never a jump in time.
  const mo = new MutationObserver(() => {
    colours()
    draw(isStill() ? last : performance.now())
    wake()
  })
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-motion"] })
  const t0 = performance.now()
  let last = t0
  const draw = (now: number) => {
    last = now
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1 : 1.5)
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr))
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
      gl.viewport(0, 0, w, h)
    }
    gl.uniform2f(u("r"), w, h)
    gl.uniform1f(u("t"), (now - t0) / 1000 + 20)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  let raf = 0
  const loop = (now: number) => {
    raf = 0
    if (document.hidden || !isVisible() || isStill()) return
    draw(now)
    raf = requestAnimationFrame(loop)
  }
  const wake = () => {
    if (!raf && !isStill()) raf = requestAnimationFrame(loop)
  }
  draw(performance.now())
  wake()
  const timer = window.setInterval(wake, 500)
  document.addEventListener("visibilitychange", wake)
  return () => {
    cancelAnimationFrame(raf)
    window.clearInterval(timer)
    mo.disconnect()
    document.removeEventListener("visibilitychange", wake)
    // Free this run's GPU objects only; the context stays alive for the next run on this canvas
    // and is released by the unmount effect above.
    gl.disableVertexAttribArray(loc)
    gl.bindBuffer(gl.ARRAY_BUFFER, null)
    gl.useProgram(null)
    if (buf) gl.deleteBuffer(buf)
    free()
  }
}
