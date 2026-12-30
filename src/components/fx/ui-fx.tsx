// Cards and controls, second wave: a bento grid with depth, a card that flips to its details, an accordion that opens
// smoothly, an endless carousel you can drag, and a before/after slider. Every one is a real control first (buttons,
// a range input, regions with names), keyboard and touch work, nothing shifts the layout, and under reduced motion
// each one switches state without travel.
import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react"
import { LazyMotion, animate, domAnimation, m, useAnimationFrame, useInView, useMotionValue } from "motion/react"
import { cn } from "@/lib/utils"
import { useAutoMotion, useFinePointer, useMotionTokens } from "./motion"
import { clamp, useOnScreen } from "./live"

// ---------------------------------------------------------------- bento

/**
 * An asymmetric grid of feature tiles that arrive one after another; on desktop the tile under the pointer lifts, its
 * picture leans toward the pointer and a soft light follows along its edge. Put <BentoCell> tiles inside; give the
 * big ones `span="md:col-span-4 md:row-span-2"`. Reduced motion: the tiles, still, with a plain hover border. Phones:
 * one column, the entrance only.
 */
export function BentoGrid({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, margin: "0px 0px -10% 0px" })
  useEffect(() => {
    ref.current?.querySelectorAll<HTMLElement>(":scope > .fx-bento").forEach((el, i) => el.style.setProperty("--fx-i", String(i)))
  }, [])
  return (
    <div ref={ref} data-on={seen || undefined} className={cn("fx-bento-grid grid auto-rows-[minmax(11rem,auto)] grid-cols-1 gap-4 md:grid-cols-6", className)}>
      {children}
    </div>
  )
}

/** One bento tile: `visual` fills its upper part (a photo, a number, a small UI), `title` and `children` sit below. */
export function BentoCell({ span = "md:col-span-2", visual, title, children, className }: { span?: string; visual?: ReactNode; title?: ReactNode; children?: ReactNode; className?: string }) {
  const fine = useFinePointer()
  const move = (e: ReactPointerEvent<HTMLElement>) => {
    if (!fine) return
    const el = e.currentTarget
    // The tile under the pointer is the lit one (also for a pointer that only sends moves).
    if (!el.hasAttribute("data-hot")) {
      el.parentElement?.querySelectorAll(":scope > [data-hot]").forEach((x) => x.removeAttribute("data-hot"))
      el.setAttribute("data-hot", "")
    }
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty("--fx-px", ((e.clientX - r.left) / r.width - 0.5).toFixed(3))
    e.currentTarget.style.setProperty("--fx-py", ((e.clientY - r.top) / r.height - 0.5).toFixed(3))
    e.currentTarget.style.setProperty("--fx-lx", `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`)
    e.currentTarget.style.setProperty("--fx-ly", `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`)
  }
  const leave = (e: ReactPointerEvent<HTMLElement>) => {
    e.currentTarget.removeAttribute("data-hot")
    e.currentTarget.style.setProperty("--fx-px", "0")
    e.currentTarget.style.setProperty("--fx-py", "0")
  }
  return (
    <article onPointerMove={move} onPointerLeave={leave} className={cn("fx-bento relative isolate flex flex-col overflow-hidden rounded-3xl border border-border bg-card", span, className)}>
      {visual ? <div className="fx-bento-visual relative min-h-[8rem] flex-1 overflow-hidden">{visual}</div> : null}
      {title || children ? (
        <div className="relative p-6 md:p-7">
          {title ? <h3 className="font-display text-xl tracking-tight md:text-2xl">{title}</h3> : null}
          {children ? <div className="mt-2 text-muted-foreground">{children}</div> : null}
        </div>
      ) : null}
    </article>
  )
}

// ---------------------------------------------------------------- flip card

/**
 * A card that turns over to show its details: a pricing plan (price on the front, what is included on the back), a
 * team member, a menu item. Hover turns it on desktop; its button turns it everywhere (keyboard and touch); `flipped`
 * controls it from the page. Both faces share one box, so the grid never moves. Reduced motion: the faces cross-fade
 * instead of turning. Phones: the button turns it.
 */
export function FlipCard({ front, back, label, flipLabel = "See what's included", backLabel = "Back", flipped: controlled, className }: { front: ReactNode; back: ReactNode; label: string; flipLabel?: string; backLabel?: string; flipped?: boolean; className?: string }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const [own, setFlipped] = useState(false)
  // `flipped` from the page wins (a monthly/yearly switch); otherwise hover and the buttons turn it.
  const flipped = controlled ?? own
  const frontRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // The face turned away is out of the tab order and hidden from screen readers.
    const f = frontRef.current as (HTMLDivElement & { inert?: boolean }) | null
    const b = backRef.current as (HTMLDivElement & { inert?: boolean }) | null
    if (f) f.inert = flipped
    if (b) b.inert = !flipped
  }, [flipped])
  const btn = "mt-auto inline-flex items-center gap-2 self-start rounded-full border border-current/20 px-4 py-2 text-sm font-medium transition-colors hover:bg-foreground/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
  return (
    <div
      role="group"
      aria-label={label}
      data-flipped={flipped || undefined}
      data-reduced={t.reduced || undefined}
      onPointerEnter={fine ? () => setFlipped(true) : undefined}
      onPointerLeave={fine ? () => setFlipped(false) : undefined}
      className={cn("fx-flip relative [perspective:1400px]", className)}
    >
      <div className="fx-flip-inner grid h-full [transform-style:preserve-3d]">
        <div ref={frontRef} aria-hidden={flipped} className="fx-flip-face col-start-1 row-start-1 flex flex-col rounded-3xl border border-border bg-card p-7">
          {front}
          <button type="button" className={btn} onClick={() => setFlipped(true)}>
            {flipLabel}
            <span aria-hidden="true">→</span>
          </button>
        </div>
        <div ref={backRef} aria-hidden={!flipped} className="fx-flip-face fx-flip-back col-start-1 row-start-1 flex flex-col rounded-3xl bg-foreground p-7 text-background">
          {back}
          <button type="button" className={btn} onClick={() => setFlipped(false)}>
            <span aria-hidden="true">←</span>
            {backLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- accordion

export interface AccordionItem {
  q: ReactNode
  a: ReactNode
}

/**
 * Questions that open smoothly to their answers (the height eases open, the answer rises in, the plus turns into a
 * minus): FAQs, menu details, opening hours. One open at a time unless `multiple`. Real buttons and named regions.
 * Reduced motion: opens at once. Phones: the same, full width.
 */
export function Accordion({ items, defaultOpen = 0, multiple = false, className }: { items: AccordionItem[]; defaultOpen?: number | null; multiple?: boolean; className?: string }) {
  const base = useId().replace(/[^a-zA-Z0-9]/g, "")
  const [open, setOpen] = useState<number[]>(defaultOpen === null ? [] : [defaultOpen])
  const toggle = (i: number) => setOpen((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : multiple ? [...cur, i] : [i]))
  return (
    <div className={cn("divide-y divide-border border-y border-border", className)}>
      {items.map((it, i) => {
        const on = open.includes(i)
        return (
          <div key={i} data-open={on || undefined} className="fx-acc">
            <h3>
              <button
                type="button"
                id={`${base}-b${i}`}
                aria-expanded={on}
                aria-controls={`${base}-p${i}`}
                onClick={() => toggle(i)}
                className="flex w-full items-center justify-between gap-6 py-6 text-left font-display text-xl tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-2xl"
              >
                <span>{it.q}</span>
                <span aria-hidden="true" className="fx-acc-icon relative h-9 w-9 shrink-0 rounded-full border border-border">
                  <span className="absolute left-1/2 top-1/2 h-px w-3.5 -translate-x-1/2 -translate-y-1/2 bg-current" />
                  <span className="fx-acc-bar absolute left-1/2 top-1/2 h-3.5 w-px -translate-x-1/2 -translate-y-1/2 bg-current" />
                </span>
              </button>
            </h3>
            <div id={`${base}-p${i}`} role="region" aria-labelledby={`${base}-b${i}`} className="fx-acc-panel">
              <div className="overflow-hidden">
                <div className="fx-acc-body pb-6 pr-12 text-base text-muted-foreground md:text-lg">{it.a}</div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- drag carousel

/**
 * An endless row of cards (testimonials, work, products) that glides on its own, pauses under the pointer or focus,
 * and can be dragged or flicked with a little inertia; the arrow buttons step it. `items`: the cards (give each a
 * width); `label`: the row's name. Reduced motion: a row the visitor scrolls or swipes, no glide. Phones: drag with a
 * finger; vertical page scroll is untouched.
 */
export function DragCarousel({ items, label, speed = 28, className }: { items: ReactNode[]; label: string; speed?: number; className?: string }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLDivElement>(null)
  const set = useRef<HTMLDivElement>(null)
  const on = useOnScreen(ref)
  const x = useMotionValue(0)
  const [w, setW] = useState(0)
  const st = useRef({ drag: false, last: 0, lastT: 0, vel: 0, moved: 0, hold: false })
  // The row drifts by itself: the drift settles after the intro; dragging and the arrow buttons still work.
  useAutoMotion()
  useEffect(() => {
    const el = set.current
    if (!el) return
    const measure = () => setW(el.offsetWidth)
    measure()
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : undefined
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [items.length])
  const wrap = (v: number) => (w > 0 ? ((((v % w) + w) % w) - w) % w : v)
  useAnimationFrame((_, delta) => {
    if (t.paused || !on || w === 0) return
    const s = st.current
    if (s.drag) return
    const dt = Math.min(64, delta) / 1000
    if (Math.abs(s.vel) > 4) {
      x.set(wrap(x.get() + s.vel * dt))
      s.vel *= Math.pow(0.04, dt)
      return
    }
    s.vel = 0
    if (!s.hold) x.set(wrap(x.get() - speed * dt))
  })
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (t.reduced) return
    const s = st.current
    s.drag = true
    s.last = e.clientX
    s.lastT = performance.now()
    s.vel = 0
    s.moved = 0
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const s = st.current
    if (!s.drag) return
    const now = performance.now()
    const dx = e.clientX - s.last
    s.moved += Math.abs(dx)
    s.vel = (dx / Math.max(1, now - s.lastT)) * 1000
    s.last = e.clientX
    s.lastT = now
    x.set(wrap(x.get() + dx))
  }
  const up = () => {
    st.current.drag = false
  }
  const step = (dir: number) => {
    const card = w / Math.max(1, items.length)
    st.current.vel = 0
    animate(x, x.get() - dir * card, { duration: t.base * 1.4, ease: t.ease, onComplete: () => x.set(wrap(x.get())) })
  }
  if (t.reduced)
    return (
      <div role="region" aria-label={label} className={cn("flex snap-x gap-5 overflow-x-auto pb-4", className)}>
        {items.map((it, i) => (
          <div key={i} className="shrink-0 snap-start">{it}</div>
        ))}
      </div>
    )
  return (
    <LazyMotion features={domAnimation}>
      <div className={cn("relative", className)}>
        <div
          ref={ref}
          role="region"
          aria-roledescription="carousel"
          aria-label={label}
          className="fx-fade-x cursor-grab touch-pan-y select-none overflow-hidden active:cursor-grabbing"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onPointerEnter={() => (st.current.hold = true)}
          onPointerLeave={() => {
            st.current.hold = false
            up()
          }}
          onFocus={() => (st.current.hold = true)}
          onBlur={() => (st.current.hold = false)}
          onClickCapture={(e) => {
            if (st.current.moved > 6) {
              e.preventDefault()
              e.stopPropagation()
            }
          }}
        >
          <m.div className="flex w-max will-change-transform" style={{ x }}>
            <div ref={set} className="flex gap-5 pr-5">
              {items.map((it, i) => (
                <div key={i} className="shrink-0">{it}</div>
              ))}
            </div>
            <div className="flex gap-5 pr-5" aria-hidden="true">
              {items.map((it, i) => (
                <div key={i} className="shrink-0">{it}</div>
              ))}
            </div>
          </m.div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          {[-1, 1].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => step(d)}
              aria-label={d < 0 ? "Previous" : "Next"}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card text-lg transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span aria-hidden="true">{d < 0 ? "←" : "→"}</span>
            </button>
          ))}
        </div>
      </div>
    </LazyMotion>
  )
}

// ---------------------------------------------------------------- before / after

/**
 * Two photos of the same place, a handle to compare them: a renovation, a clean, a retouch, a garden. Drag the handle,
 * tap anywhere, or use the arrow keys (it is a range input). The first time it comes into view the handle nudges left
 * and right once, so visitors see it moves. Reduced motion: no nudge. Phones: drag sideways; vertical scrolling stays
 * the page's.
 */
export function BeforeAfter({
  before,
  after,
  beforeLabel = "Before",
  afterLabel = "After",
  start = 50,
  hint = true,
  className,
}: {
  before: { src: string; alt: string }
  after: { src: string; alt: string }
  beforeLabel?: string
  afterLabel?: string
  start?: number
  hint?: boolean
  className?: string
}) {
  const t = useMotionTokens()
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, margin: "0px 0px -20% 0px" })
  const [pos, setPos] = useState(start)
  const touched = useRef(false)
  useEffect(() => {
    if (!seen || !hint || t.reduced || touched.current) return
    const keys = [start, start - 18, start + 18, start]
    let raf = 0
    const t0 = performance.now() + 350
    const dur = 2100
    const ease = (v: number) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2)
    const tick = (now: number) => {
      if (touched.current) return
      const p = clamp((now - t0) / dur)
      const seg = Math.min(keys.length - 2, Math.floor(p * (keys.length - 1)))
      const local = ease(p * (keys.length - 1) - seg)
      setPos(keys[seg]! + (keys[seg + 1]! - keys[seg]!) * local)
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [seen, hint, t.reduced, start])
  return (
    <div ref={ref} className={cn("group relative isolate overflow-hidden rounded-3xl bg-muted", className)} style={{ "--fx-pos": `${pos}%` } as CSSProperties}>
      <img src={after.src} alt={after.alt} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      <img src={before.src} alt={before.alt} className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }} draggable={false} />
      <span aria-hidden="true" className="absolute left-4 top-4 rounded-full bg-black/55 px-3 py-1 text-xs font-medium uppercase tracking-[0.16em] text-white backdrop-blur-sm transition-opacity" style={{ opacity: pos > 14 ? 1 : 0 }}>
        {beforeLabel}
      </span>
      <span aria-hidden="true" className="absolute right-4 top-4 rounded-full bg-black/55 px-3 py-1 text-xs font-medium uppercase tracking-[0.16em] text-white backdrop-blur-sm transition-opacity" style={{ opacity: pos < 86 ? 1 : 0 }}>
        {afterLabel}
      </span>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ transform: `translateX(${pos}%)` }}>
        <span className="absolute inset-y-0 left-0 w-[2px] -translate-x-1/2 bg-white shadow-[0_0_12px_rgba(0,0,0,0.35)]" />
        <span className="absolute left-0 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-sm font-semibold text-neutral-900 shadow-[0_8px_24px_rgba(0,0,0,0.3)] ring-offset-2 group-focus-within:ring-2 group-focus-within:ring-ring">
          ⟷
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={0.5}
        value={pos}
        aria-label={`${beforeLabel} and ${afterLabel}: drag to compare`}
        onChange={(e) => {
          touched.current = true
          setPos(Number(e.currentTarget.value))
        }}
        onPointerDown={() => (touched.current = true)}
        className="absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
      />
    </div>
  )
}
