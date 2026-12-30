// The budget every canvas effect keeps (shared by shaders.tsx and particles.tsx). Created only when it scrolls into view
// and after first paint; pixel ratio capped (1 on phones); the loop stops off-screen and in a hidden tab; reduced motion
// draws one still frame; no WebGL, a device that asks to save data or a weak one (< 4 GB, < 4 cores) gets the CSS fallback
// the component paints under the canvas. A WebGL context belongs to the canvas: a re-run frees only its own GPU objects,
// and the context is lost once, on unmount.
import { useEffect, useRef, useState, type RefObject } from "react"
import { useAutoMotion } from "./motion"

export type Rgb = [number, number, number]

/** A theme token (bare HSL triplet, e.g. `--primary`) as 0..1 RGB. */
export function tokenRgb(name: string): Rgb {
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

/** A theme token as a CSS colour for a 2D canvas, with alpha. */
export function tokenColor(name: string, alpha = 1): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "0 0% 50%"
  return `hsl(${raw} / ${alpha})`
}

export function capableDevice(): boolean {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  if (nav.connection?.saveData) return false
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return false
  if (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency < 4) return false
  return "IntersectionObserver" in window
}

/** 1 on phones, up to `max` elsewhere. */
export function cappedDpr(max = 1.5): number {
  return Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1 : max)
}

/**
 * Says "this effect has drawn real frames": a bubbling `fx-drawn` event from the element and `data-fx-drawn` on it.
 * Canvas effects call it after their first live frame, never on a fallback, so a host (the effects library's
 * previews) can keep a still until the effect has really drawn.
 */
export function signalDrawn(el: Element | null | undefined): void {
  if (!el || (el as HTMLElement).dataset?.fxDrawn) return
  ;(el as HTMLElement).dataset.fxDrawn = "1"
  el.dispatchEvent(new CustomEvent("fx-drawn", { bubbles: true }))
}

/** What a run gets: draw one frame at `now` (ms); return a cleanup. */
export interface CanvasRun {
  /** `redraw`: a fresh frame for the same moment (a theme or size change while still); never throttled away. */
  frame: (now: number, redraw?: boolean) => void
  /** Redraw after the theme changed (colours re-read). */
  theme?: () => void
  dispose: () => void
}

/**
 * Starts `create(canvas)` when the canvas scrolls into view (after an idle moment), runs `frame` on rAF while it is
 * visible and the tab is shown, one frame only under reduced motion. When `reduced` turns true later (the intro
 * settled) the loop stops on the frame it shows: no new run, no jump. `create` returns undefined when it cannot run
 * (no context): the component keeps its fallback. Returns the state for the fade-in.
 */
export function useCanvasLoop(
  ref: RefObject<HTMLCanvasElement | null>,
  create: (canvas: HTMLCanvasElement) => CanvasRun | undefined,
  opts: { reduced: boolean; needsGpu?: boolean; deps: readonly unknown[] },
): "idle" | "ready" | "fallback" {
  // Every canvas field loops by itself: it plays as the intro and settles (opts.reduced is the paused token).
  useAutoMotion()
  const stillRef = useRef(opts.reduced)
  const wakeRef = useRef<() => void>(() => {})
  const [state, setState] = useState<"idle" | "ready" | "fallback">("idle")
  const createRef = useRef(create)
  createRef.current = create
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    if (opts.needsGpu && !capableDevice()) {
      setState("fallback")
      return
    }
    if (!("IntersectionObserver" in window)) {
      setState("fallback")
      return
    }
    let run: CanvasRun | undefined
    let started = false
    let visible = false
    let disposed = false
    let raf = 0
    let last = 0
    let pending: (() => void) | undefined
    // While still, a redraw (theme, size) repeats the moment it stopped on, never a jump in time.
    const at = () => (stillRef.current && last ? last : performance.now())
    const loop = (now: number) => {
      raf = 0
      if (!run || document.hidden || !visible || stillRef.current) return
      last = now
      run.frame(now)
      raf = requestAnimationFrame(loop)
    }
    const wake = () => {
      if (!raf && run && visible && !document.hidden && !stillRef.current) raf = requestAnimationFrame(loop)
    }
    wakeRef.current = wake
    const go = () => {
      pending = undefined
      if (disposed || started) return
      started = true
      run = createRef.current(canvas)
      setState(run ? "ready" : "fallback")
      if (!run) return
      run.frame(performance.now())
      signalDrawn(canvas)
      wake()
    }
    const io = new IntersectionObserver((entries) => {
      visible = entries.some((e) => e.isIntersecting)
      if (!visible) return
      if (started) return wake()
      if (pending) return
      const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
      if (w.requestIdleCallback) {
        const id = w.requestIdleCallback(go, { timeout: 600 })
        pending = () => w.cancelIdleCallback?.(id)
        return
      }
      const id = window.setTimeout(go, 120)
      pending = () => window.clearTimeout(id)
    })
    io.observe(canvas)
    const mo = new MutationObserver(() => {
      if (!run) return
      run.theme?.()
      run.frame(at(), true)
    })
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style", "data-motion"] })
    // A resize while still (reduced motion) needs a fresh frame at the new size.
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => run && !raf && run.frame(at(), true)) : undefined
    ro?.observe(canvas)
    document.addEventListener("visibilitychange", wake)
    return () => {
      disposed = true
      io.disconnect()
      mo.disconnect()
      ro?.disconnect()
      pending?.()
      cancelAnimationFrame(raf)
      document.removeEventListener("visibilitychange", wake)
      run?.dispose()
      wakeRef.current = () => {}
    }
  }, [opts.needsGpu, ...opts.deps])
  // Settle and wake without a new run: the loop checks the ref each frame and stops where it is.
  useEffect(() => {
    stillRef.current = opts.reduced
    if (!opts.reduced) wakeRef.current()
  }, [opts.reduced])
  return state
}

/** Keeps the canvas' backing store at its CSS size times the capped DPR. Returns true when it changed. */
export function fitCanvas(canvas: HTMLCanvasElement, maxDpr = 1.5): boolean {
  const dpr = cappedDpr(maxDpr)
  const w = Math.max(1, Math.floor(canvas.clientWidth * dpr))
  const h = Math.max(1, Math.floor(canvas.clientHeight * dpr))
  if (canvas.width === w && canvas.height === h) return false
  canvas.width = w
  canvas.height = h
  return true
}

/**
 * A full-screen fragment shader on `canvas`: uniforms `r` (px size) and `t` (seconds, times `speed`), plus the colour
 * uniforms from `colours` (uniform name -> theme token). The caller keeps `glRef` and loses the context on unmount.
 */
export function shaderRun(
  canvas: HTMLCanvasElement,
  frag: string,
  colours: Record<string, string>,
  speed: number,
  glRef: { current: WebGLRenderingContext | null },
): CanvasRun | undefined {
  const gl = glRef.current ?? glContext(canvas, { antialias: false, alpha: false, powerPreference: "low-power" })
  if (!gl || gl.isContextLost()) return undefined
  glRef.current = gl
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)
    if (!s) return null
    gl.shaderSource(s, src)
    gl.compileShader(s)
    if (gl.getShaderParameter(s, gl.COMPILE_STATUS)) return s
    gl.deleteShader(s)
    return null
  }
  const v = sh(gl.VERTEX_SHADER, "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}")
  const f = sh(gl.FRAGMENT_SHADER, frag)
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
  const uR = gl.getUniformLocation(prog, "r")
  const uT = gl.getUniformLocation(prog, "t")
  const theme = () => {
    for (const [uniform, token] of Object.entries(colours)) gl.uniform3fv(gl.getUniformLocation(prog, uniform), tokenRgb(token))
  }
  theme()
  const t0 = performance.now()
  return {
    theme,
    frame: (now) => {
      if (fitCanvas(canvas)) gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uR, canvas.width, canvas.height)
      gl.uniform1f(uT, ((now - t0) / 1000) * speed + 20)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose: () => {
      // This run's GPU objects only; the context stays for the next run on this canvas.
      gl.disableVertexAttribArray(loc)
      gl.bindBuffer(gl.ARRAY_BUFFER, null)
      gl.useProgram(null)
      if (buf) gl.deleteBuffer(buf)
      free()
    },
  }
}

/** Loses the WebGL context once, when the canvas leaves the page. */
export function useGlContext() {
  const glRef = useRef<WebGLRenderingContext | null>(null)
  useEffect(
    () => () => {
      glRef.current?.getExtension("WEBGL_lose_context")?.loseContext()
      glRef.current = null
    },
    [],
  )
  return glRef
}

/**
 * Runs `cb` once the page has painted and settled: after the load event, then an idle moment (2 s at most). Heavy
 * scenes (three.js and a model) start here, so they never compete with the page's own first paint. Returns a cancel.
 */
export function whenSettled(cb: () => void): () => void {
  let cancel = () => {}
  let done = false
  const idle = () => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => !done && cb(), { timeout: 2000 })
      cancel = () => w.cancelIdleCallback?.(id)
    } else {
      const id = window.setTimeout(() => !done && cb(), 300)
      cancel = () => window.clearTimeout(id)
    }
  }
  if (document.readyState === "complete") idle()
  else {
    const onLoad = () => idle()
    window.addEventListener("load", onLoad, { once: true })
    cancel = () => window.removeEventListener("load", onLoad)
  }
  return () => {
    done = true
    cancel()
  }
}

/**
 * Whether this browser gives a WebGL2 context at all (three.js needs WebGL2), checked on a throwaway canvas
 * before any 3D code is fetched: a fast one first, then a slower one, the same two the scenes ask for
 * (sceneRenderer). A raw `getContext` answers null in silence, so a browser with none keeps the still and
 * the console stays clean.
 */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas")
    const gl = (c.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) ?? c.getContext("webgl2")) as WebGL2RenderingContext | null
    gl?.getExtension("WEBGL_lose_context")?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

/**
 * A three.js scene's renderer on a context the scene asks for itself, quietly: a fast context, once more
 * after a short wait (a GPU still waking, several previews starting together), then a slower one rather
 * than none (see webglRenderer). three.js only ever gets a context that exists, so it never logs "could not
 * create a WebGL context" (three console errors the console showed as "an error on the page", staging
 * 09.11). Undefined when the browser gives none: the scene keeps its still in silence.
 */
export async function sceneRenderer<R>(canvas: HTMLCanvasElement, attributes: WebGLContextAttributes, make: (context: WebGL2RenderingContext, strict: boolean) => R, wait = 600): Promise<R | undefined> {
  const ask = (strict: boolean) => {
    try {
      return canvas.getContext("webgl2", { ...attributes, failIfMajorPerformanceCaveat: strict }) as WebGL2RenderingContext | null
    } catch {
      return null
    }
  }
  let strict = true
  let context = ask(true)
  if (!context) {
    await new Promise((r) => setTimeout(r, wait))
    context = ask(true)
  }
  if (!context) {
    strict = false
    context = ask(false)
  }
  if (!context) return undefined
  try {
    return make(context, strict)
  } catch {
    return undefined
  }
}

/** A `<link rel="preload">` for a file the page will fetch soon (a model: `as="fetch"`, the loader's CORS mode). Once per URL. */
export function preloadOnce(href: string, as: "fetch" | "image" = "fetch"): void {
  if (typeof document === "undefined") return
  // Compared by attribute, not by a CSS selector: `CSS.escape` is missing outside browsers (jsdom,
  // the build's render check), where it threw after the page settled and failed the whole page.
  if ([...document.head.querySelectorAll<HTMLLinkElement>('link[rel="preload"]')].some((l) => l.getAttribute("href") === href)) return
  const l = document.createElement("link")
  l.rel = "preload"
  l.as = as
  l.href = href
  if (as === "fetch") l.crossOrigin = "anonymous"
  document.head.appendChild(l)
}

/**
 * A WebGL renderer from `make(strict)`, with more tries after a refusal. A browser can refuse the first context
 * of a page (several previews starting together, a GPU still waking, Chrome before its software fallback is up,
 * a GPU it lists as slow) and give the next: a hero that gave up at once stayed on its still (the car never moved)
 * or fell back to a scene built in code (the white jet turned noir), CEO 09.11. `strict` asks the browser to
 * refuse a slow (software) context; the last try does not, and the device tier (cores, memory, data saver)
 * still keeps three.js off weak devices. Undefined when every try fails.
 */
export async function webglRenderer<R>(make: (strict: boolean) => R, wait = 600): Promise<R | undefined> {
  try {
    return make(true)
  } catch {
    await new Promise((r) => setTimeout(r, wait))
    try {
      return make(true)
    } catch {
      try {
        return make(false)
      } catch {
        return undefined
      }
    }
  }
}

/** A raw WebGL context for a shader effect: a fast one if the browser has it, else whatever it gives (see webglRenderer). */
export function glContext(canvas: HTMLCanvasElement, attrs: WebGLContextAttributes): WebGLRenderingContext | null {
  return (
    (canvas.getContext("webgl", { ...attrs, failIfMajorPerformanceCaveat: true }) as WebGLRenderingContext | null) ??
    (canvas.getContext("webgl", { ...attrs, failIfMajorPerformanceCaveat: false }) as WebGLRenderingContext | null)
  )
}
