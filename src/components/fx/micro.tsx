// Transitions and micro-interactions, second wave: view transitions (with a circular reveal), a nav whose underline
// glides and whose links lean toward the pointer, a blend cursor, smooth anchor jumps that land focus, and form
// feedback (a submit button that morphs through sending to done, and toasts). Each one is feedback, never decoration:
// it says what changed. Under reduced motion the state still changes and is announced; nothing travels.
import { useCallback, useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react"
import { flushSync } from "react-dom"
import { LazyMotion, domAnimation, m, useMotionValue, useSpring } from "motion/react"
import { cn } from "@/lib/utils"
import { useFinePointer, useMotionTokens } from "./motion"

const prefersReduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

// ---------------------------------------------------------------- view transitions

/**
 * Runs a state change as a view transition: the old view fades and settles out while the new one rises in. Given an
 * `origin` (a click point in px), the new view opens as a circle from there instead (a theme switch, a tab). Browsers
 * without view transitions, and reduced motion, get the plain change. Wrap the setState: `viewTransition(() => setTab(2))`.
 */
export function viewTransition(update: () => void, origin?: { x: number; y: number }) {
  const d = typeof document !== "undefined" ? (document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } }) : undefined
  if (!d?.startViewTransition || prefersReduced()) return update()
  const root = d.documentElement
  if (origin) {
    const r = Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y))
    root.style.setProperty("--fx-vt-x", `${origin.x}px`)
    root.style.setProperty("--fx-vt-y", `${origin.y}px`)
    root.style.setProperty("--fx-vt-r", `${Math.ceil(r)}px`)
    root.dataset.fxVt = "circle"
  } else root.dataset.fxVt = "fade"
  const vt = d.startViewTransition(() => flushSync(update))
  vt.finished.finally(() => delete root.dataset.fxVt)
}

/** The hook form: `const go = useViewTransition(); go(() => setView("menu"), event)`. */
export function useViewTransition() {
  return useCallback((update: () => void, e?: { clientX: number; clientY: number }) => viewTransition(update, e ? { x: e.clientX, y: e.clientY } : undefined), [])
}

// ---------------------------------------------------------------- magnetic nav

export interface NavLink {
  label: string
  href: string
}

/**
 * The site's top links: an underline glides to the link under the pointer (and rests under the current page), and
 * each link leans a few pixels toward the pointer. `active`: the current href. Real links, keyboard focus moves the
 * underline too. Reduced motion: the underline jumps, no lean. Phones: the underline under the current page.
 */
export function MagneticNav({ links, active, className, label = "Main" }: { links: NavLink[]; active?: string; className?: string; label?: string }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const list = useRef<HTMLUListElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const current = Math.max(0, links.findIndex((l) => l.href === active))
  const x = useMotionValue(0)
  const w = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 320, damping: 32 })
  const sw = useSpring(w, { stiffness: 320, damping: 32 })
  const place = useCallback(
    (i: number) => {
      const el = list.current?.querySelectorAll<HTMLElement>("[data-fx-link]")[i]
      if (!el) return
      const tx = el.offsetLeft
      const tw = el.offsetWidth / 100
      if (t.reduced) {
        x.jump(tx)
        w.jump(tw)
        sx.jump(tx)
        sw.jump(tw)
      } else {
        x.set(tx)
        w.set(tw)
      }
    },
    [t.reduced, x, w, sx, sw],
  )
  useEffect(() => {
    place(hover ?? current)
  }, [hover, current, place])
  useEffect(() => {
    const onResize = () => place(hover ?? current)
    window.addEventListener("resize", onResize)
    const id = window.setTimeout(onResize, 120)
    return () => {
      window.removeEventListener("resize", onResize)
      window.clearTimeout(id)
    }
  }, [hover, current, place])
  const lean = (e: ReactPointerEvent<HTMLAnchorElement>) => {
    if (!fine || t.reduced) return
    const r = e.currentTarget.getBoundingClientRect()
    const dx = (e.clientX - (r.left + r.width / 2)) * 0.14
    const dy = (e.clientY - (r.top + r.height / 2)) * 0.3
    ;(e.currentTarget.firstElementChild as HTMLElement | null)?.style.setProperty("transform", `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`)
  }
  const rest = (e: ReactPointerEvent<HTMLAnchorElement>) => (e.currentTarget.firstElementChild as HTMLElement | null)?.style.removeProperty("transform")
  return (
    <LazyMotion features={domAnimation}>
      <nav aria-label={label} className={className}>
        <ul ref={list} className="relative flex items-center gap-[0.4em]" onPointerLeave={() => setHover(null)}>
          {links.map((l, i) => (
            <li key={l.href}>
              <a
                href={l.href}
                data-fx-link=""
                aria-current={i === current && active ? "page" : undefined}
                onPointerEnter={() => setHover(i)}
                onPointerMove={(e) => {
                  if (hover !== i) setHover(i)
                  lean(e)
                }}
                onPointerLeave={rest}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className={cn("relative inline-block px-[0.6em] py-[0.4em] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", (hover ?? current) === i ? "text-foreground" : "text-muted-foreground")}
              >
                <span className="inline-block transition-transform duration-300 ease-out">{l.label}</span>
              </a>
            </li>
          ))}
          <m.span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 h-[0.14em] min-h-[2px] w-[100px] origin-left rounded-full bg-primary" style={{ x: sx, scaleX: sw }} />
        </ul>
      </nav>
    </LazyMotion>
  )
}

// ---------------------------------------------------------------- blend cursor

/**
 * A disc that trails the pointer and inverts what it passes over; it swells over links, buttons and anything marked
 * `data-cursor`. The native pointer stays. A studio, a portfolio, a music or fashion site; once, in App. Desktop only:
 * nothing on touch screens or under reduced motion.
 */
export function CursorBlend({ size = 26, grow = 3 }: { size?: number; grow?: number }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const dot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = dot.current
    if (!el || !fine || t.reduced) return
    let raf = 0
    let x = -100
    let y = -100
    let tx = -100
    let ty = -100
    let s = 1
    let ts = 1
    let shown = false
    const onMove = (e: PointerEvent) => {
      tx = e.clientX
      ty = e.clientY
      if (!shown) {
        x = tx
        y = ty
        shown = true
        el.style.opacity = "1"
      }
      const target = e.target instanceof Element ? e.target.closest("a, button, [role=button], input, select, textarea, label, [data-cursor]") : null
      ts = target ? grow : 1
    }
    const onLeave = () => {
      shown = false
      el.style.opacity = "0"
    }
    const tick = () => {
      x += (tx - x) * 0.2
      y += (ty - y) * 0.2
      s += (ts - s) * 0.16
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${s.toFixed(3)})`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    window.addEventListener("pointermove", onMove, { passive: true })
    document.documentElement.addEventListener("pointerleave", onLeave)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener("pointermove", onMove)
      document.documentElement.removeEventListener("pointerleave", onLeave)
    }
  }, [fine, t.reduced, grow])
  if (!fine || t.reduced) return null
  return <div ref={dot} aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-[90] rounded-full bg-white opacity-0 mix-blend-difference transition-opacity duration-300" style={{ width: size, height: size }} />
}

// ---------------------------------------------------------------- smooth anchors

/**
 * In-page links (`href="#…"`) glide to their section with an eased scroll, stop under the sticky header (`offset` px),
 * move keyboard focus to the section and give its heading a brief highlight, so the visitor sees where they landed.
 * A wheel or touch cancels the glide. Once, in App. Reduced motion: an instant jump, focus and the highlight.
 */
export function SmoothAnchors({ offset = 80 }: { offset?: number }) {
  useEffect(() => {
    let raf = 0
    let cancel = () => {}
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null
      const hash = a?.getAttribute("href") ?? ""
      if (!a || hash.length < 2) return
      const target = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (!target) return
      e.preventDefault()
      cancel()
      const land = () => {
        history.pushState(null, "", hash)
        if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1")
        target.focus({ preventScroll: true })
        target.classList.remove("fx-landed")
        void target.offsetWidth
        target.classList.add("fx-landed")
        window.setTimeout(() => target.classList.remove("fx-landed"), 1600)
      }
      const to = Math.max(0, target.getBoundingClientRect().top + window.scrollY - offset)
      if (prefersReduced()) {
        window.scrollTo(0, to)
        return land()
      }
      const from = window.scrollY
      const dist = to - from
      const dur = Math.min(1100, Math.max(450, Math.abs(dist) * 0.45))
      const t0 = performance.now()
      const ease = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2)
      const stop = () => cancel()
      cancel = () => {
        cancelAnimationFrame(raf)
        window.removeEventListener("wheel", stop)
        window.removeEventListener("touchstart", stop)
        cancel = () => {}
      }
      window.addEventListener("wheel", stop, { passive: true })
      window.addEventListener("touchstart", stop, { passive: true })
      const tick = (now: number) => {
        const p = Math.min(1, (now - t0) / dur)
        window.scrollTo(0, from + dist * ease(p))
        if (p < 1) raf = requestAnimationFrame(tick)
        else {
          cancel()
          land()
        }
      }
      raf = requestAnimationFrame(tick)
    }
    document.addEventListener("click", onClick)
    return () => {
      cancel()
      document.removeEventListener("click", onClick)
    }
  }, [offset])
  return null
}

// ---------------------------------------------------------------- form feedback

export type SubmitState = "idle" | "loading" | "success" | "error"

/**
 * A submit button that shows what is happening without changing size: the label gives way to a spinner while sending,
 * a drawn check when done, and on an error it shakes once and says so. The state is also announced to screen readers.
 * Pass `state` from your form. Reduced motion: the same states, no spin travel and no shake.
 */
export function SubmitButton({
  state = "idle",
  children,
  doneLabel = "Sent",
  errorLabel = "Try again",
  sendingLabel = "Sending",
  className,
  ...rest
}: { state?: SubmitState; children: ReactNode; doneLabel?: string; errorLabel?: string; sendingLabel?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const live = state === "loading" ? `${sendingLabel}…` : state === "success" ? doneLabel : state === "error" ? errorLabel : ""
  return (
    <button
      type="submit"
      {...rest}
      aria-disabled={state === "loading" || undefined}
      data-state={state}
      onClick={(e) => {
        if (state === "loading") e.preventDefault()
        rest.onClick?.(e)
      }}
      className={cn(
        "fx-submit relative inline-grid h-12 min-w-[10rem] place-items-center overflow-hidden rounded-full bg-primary px-7 font-medium text-primary-foreground shadow-sm transition-[background-color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      <span className="fx-submit-label col-start-1 row-start-1">{children}</span>
      <span aria-hidden="true" className="fx-submit-spin col-start-1 row-start-1 h-5 w-5 rounded-full border-2 border-current border-r-transparent" />
      <span aria-hidden="true" className="fx-submit-done col-start-1 row-start-1 inline-flex items-center gap-2">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} />
        </svg>
        {doneLabel}
      </span>
      <span aria-hidden="true" className="fx-submit-error col-start-1 row-start-1">{errorLabel}</span>
      <span className="sr-only" role="status" aria-live="polite">{live}</span>
    </button>
  )
}

export interface ToastInput {
  title: string
  body?: string
  tone?: "success" | "error" | "info"
  ms?: number
}
interface ToastItem extends ToastInput {
  id: number
  leaving?: boolean
}

const toastListeners = new Set<(t: ToastItem) => void>()
let toastSeq = 0

/** Shows a toast in the <Toaster/> (render the Toaster once, in App). Returns its id. */
export function toast(input: ToastInput): number {
  const item = { ...input, id: ++toastSeq }
  toastListeners.forEach((fn) => fn(item))
  return item.id
}

/**
 * Where toasts appear: bottom right on desktop, bottom centre on phones; each rises in, a drawn icon says how it went,
 * and it leaves on its own (hover or focus keeps it). Announced politely to screen readers; a close button on each.
 * Reduced motion: toasts fade in and out.
 */
export function Toaster({ className, max = 3 }: { className?: string; max?: number }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const timers = useRef(new Map<number, number>())
  const dismiss = useCallback((id: number) => {
    setItems((all) => all.map((x) => (x.id === id ? { ...x, leaving: true } : x)))
    window.setTimeout(() => setItems((all) => all.filter((x) => x.id !== id)), 320)
  }, [])
  const arm = useCallback(
    (item: ToastItem) => {
      window.clearTimeout(timers.current.get(item.id))
      timers.current.set(item.id, window.setTimeout(() => dismiss(item.id), item.ms ?? 4200))
    },
    [dismiss],
  )
  useEffect(() => {
    const on = (item: ToastItem) => {
      setItems((all) => [...all.slice(-(max - 1)), item])
      arm(item)
    }
    toastListeners.add(on)
    const map = timers.current
    return () => {
      toastListeners.delete(on)
      map.forEach((id) => window.clearTimeout(id))
    }
  }, [arm, max])
  return (
    <div role="region" aria-label="Notifications" className={cn("pointer-events-none fixed inset-x-4 bottom-4 z-[80] flex flex-col items-center gap-3 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end", className)}>
      <div aria-live="polite" className="contents">
        {items.map((it) => (
          <div
            key={it.id}
            data-leaving={it.leaving || undefined}
            data-tone={it.tone ?? "info"}
            onPointerEnter={() => window.clearTimeout(timers.current.get(it.id))}
            onPointerLeave={() => arm(it)}
            className="fx-toast pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-border bg-card p-4 pr-3 text-card-foreground shadow-[0_18px_50px_-18px_rgba(0,0,0,0.35)]"
            style={{ "--fx-toast-ms": `${it.ms ?? 4200}ms` } as CSSProperties}
          >
            <span aria-hidden="true" className="fx-toast-icon mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={it.tone === "error" ? "M7 7l10 10M17 7L7 17" : it.tone === "success" ? "M5 12.5l4.5 4.5L19 7.5" : "M12 8v.01M12 11v5"} pathLength={1} />
              </svg>
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium leading-snug">{it.title}</p>
              {it.body ? <p className="mt-1 text-sm text-muted-foreground">{it.body}</p> : null}
            </div>
            <button type="button" aria-label="Dismiss" onClick={() => dismiss(it.id)} className="rounded-full p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M7 7l10 10M17 7L7 17" />
              </svg>
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
