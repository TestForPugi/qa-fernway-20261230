// Scroll stories, second wave: a scrubbed picture sequence, a sideways timeline, a drawn line, a portal to fly
// through, a gallery in depth, words along a curve and a striped image reveal. Every pinned piece is only as tall as
// its content needs (one screen of scroll per step at most), transform, opacity and clip-path only, and under reduced
// motion each one is a plain, still, readable layout.
import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { LazyMotion, domAnimation, m, useInView, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"
import { useAutoMotion, useMotionTokens } from "./motion"
import { clamp, seeded, useOnScreen } from "./live"
import { FxMissing, photoMark, useFxPhoto, type FxPhotoState } from "./photo"

// ---------------------------------------------------------------- scrubbed sequence

export interface ScrubFrame {
  src: string
  alt: string
  title: string
  body?: string
}

function ScrubPicture({ f, i, n, p }: { f: ScrubFrame; i: number; n: number; p: MotionValue<number> }) {
  // Offsets stay inside 0..1 and never decrease: the scroll timeline runs them in the compositor.
  const opacity = useTransform(p, [clamp((i - 0.22) / n), clamp(i / n)], [i === 0 ? 1 : 0, 1])
  const scale = useTransform(p, [clamp((i - 0.22) / n), clamp((i + 1) / n)], [1.16, 1])
  return (
    <m.img src={f.src} alt={f.alt} draggable={false} loading={i < 2 ? "eager" : "lazy"} decoding="async" className="absolute inset-0 h-full w-full object-cover will-change-transform" style={{ opacity, scale }} />
  )
}

function ScrubCaption({ f, i, n, p }: { f: ScrubFrame; i: number; n: number; p: MotionValue<number> }) {
  // One caption at a time: the old one leaves just before its frame ends, the new one arrives just after.
  const a = clamp(i / n)
  const b = clamp(i / n + 0.06)
  const c = clamp((i + 1) / n - 0.07)
  const d = clamp((i + 1) / n - 0.01)
  const opacity = useTransform(p, [a, b, c, d], [i === 0 ? 1 : 0, 1, 1, i === n - 1 ? 1 : 0])
  const y = useTransform(p, [a, b, c, d], [i === 0 ? 0 : 24, 0, 0, i === n - 1 ? 0 : -24])
  return (
    <m.div className="col-start-1 row-start-1" style={{ opacity, y }}>
      <p className="mb-3 font-mono text-xs tracking-[0.2em] text-muted-foreground md:text-sm">{`${String(i + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`}</p>
      <h3 className="font-display text-3xl leading-[1.02] tracking-tight md:text-5xl">{f.title}</h3>
      {f.body ? <p className="mt-4 max-w-md text-base text-muted-foreground md:text-lg">{f.body}</p> : null}
    </m.div>
  )
}

function ScrubTick({ i, n, p }: { i: number; n: number; p: MotionValue<number> }) {
  const scaleX = useTransform(p, [i / n, (i + 1) / n], [0, 1])
  return (
    <span className="relative h-[3px] flex-1 overflow-hidden rounded-full bg-foreground/15">
      <m.span className="absolute inset-0 origin-left rounded-full bg-primary" style={{ scaleX }} />
    </span>
  )
}

/**
 * A picture sequence scrubbed by the scroll: the section holds still while frames cross-fade and push in, the caption
 * changes with each one and a segmented bar shows where the visitor is. How a product is made, a day at the hotel,
 * a renovation in four steps. `frames`: 3-6 { src, alt, title, body }. Reduced motion: the frames and captions as a
 * plain list. Phones: the picture above the caption.
 */
export function ScrollScrub({ frames, className, label = "The story in pictures" }: { frames: ScrubFrame[]; className?: string; label?: string }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })
  const n = frames.length
  if (t.reduced || n === 0)
    return (
      <section aria-label={label} className={cn("space-y-14 px-6 py-16 md:px-12", className)}>
        {frames.map((f, i) => (
          <div key={i} className="grid items-center gap-6 md:grid-cols-[5fr_7fr] md:gap-12">
            <div>
              <h3 className="font-display text-3xl tracking-tight md:text-5xl">{f.title}</h3>
              {f.body ? <p className="mt-3 text-muted-foreground md:text-lg">{f.body}</p> : null}
            </div>
            <img src={f.src} alt={f.alt} loading="lazy" className="aspect-[16/10] w-full rounded-3xl object-cover" />
          </div>
        ))}
      </section>
    )
  return (
    <LazyMotion features={domAnimation}>
      <section ref={ref} aria-label={label} className={cn("relative", className)} style={{ height: `${n * 85 + 30}svh` }}>
        <div className="sticky top-0 grid h-svh grid-rows-[minmax(0,1fr)_auto] gap-6 px-5 py-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:grid-rows-1 md:items-center md:gap-14 md:px-12 md:py-10">
          <div className="order-2 grid md:order-1">
            {frames.map((f, i) => (
              <ScrubCaption key={i} f={f} i={i} n={n} p={scrollYProgress} />
            ))}
            <div className="col-start-1 row-start-2 mt-8 flex gap-2" aria-hidden="true">
              {frames.map((_, i) => (
                <ScrubTick key={i} i={i} n={n} p={scrollYProgress} />
              ))}
            </div>
          </div>
          <div className="relative order-1 min-h-0 overflow-hidden rounded-3xl bg-muted md:order-2 md:aspect-[4/3.4] md:h-auto">
            {frames.map((f, i) => (
              <ScrubPicture key={i} f={f} i={i} n={n} p={scrollYProgress} />
            ))}
          </div>
        </div>
      </section>
    </LazyMotion>
  )
}

// ---------------------------------------------------------------- pinned timeline

export interface TimelineItem {
  when: string
  title: string
  body?: string
}

function TimelineEntry({ item, i, n, p }: { item: TimelineItem; i: number; n: number; p: MotionValue<number> }) {
  const at = n > 1 ? 0.05 + (i / (n - 1)) * 0.9 : 0.5
  const on = useTransform(p, [clamp(at - 0.08), clamp(at)], [i === 0 ? 1 : 0, 1])
  const dim = useTransform(on, [0, 1], [0.32, 1])
  const dot = useTransform(on, [0, 1], [0.6, 1])
  return (
    <li className="relative w-[78vw] shrink-0 pr-8 pt-12 md:w-[26rem] md:pr-14">
      <m.span aria-hidden="true" className="absolute left-0 top-[1.05rem] h-4 w-4 -translate-y-1/2 rounded-full border-2 border-primary bg-background" style={{ scale: dot }} />
      <m.span aria-hidden="true" className="absolute left-0 top-[1.05rem] h-4 w-4 -translate-y-1/2 rounded-full bg-primary" style={{ opacity: on, scale: dot }} />
      <m.div style={{ opacity: dim }}>
        <p className="font-display text-5xl tracking-tight text-primary md:text-7xl">{item.when}</p>
        <h3 className="mt-4 font-display text-2xl tracking-tight md:text-3xl">{item.title}</h3>
        {item.body ? <p className="mt-3 max-w-sm text-base text-muted-foreground md:text-lg">{item.body}</p> : null}
      </m.div>
    </li>
  )
}

/**
 * A history or a roadmap that slides sideways while the section holds: the line fills, each year lights up as it
 * passes. `items`: 4-8 { when, title, body }; `heading`: the section title. Reduced motion: a row the visitor swipes
 * or scrolls sideways, all entries lit. Phones: the same, one entry wide.
 */
export function PinnedTimeline({ items, heading, className }: { items: TimelineItem[]; heading?: ReactNode; className?: string }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const track = useRef<HTMLOListElement>(null)
  const [dist, setDist] = useState(0)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })
  const x = useTransform(scrollYProgress, [0.05, 0.95], [0, -dist])
  const fill = useTransform(scrollYProgress, [0.05, 0.95], [0, 1])
  useEffect(() => {
    const el = track.current
    if (!el) return
    const measure = () => setDist(Math.max(0, el.scrollWidth - (el.parentElement?.clientWidth ?? window.innerWidth)))
    measure()
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : undefined
    ro?.observe(el)
    window.addEventListener("resize", measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [items.length])
  const n = items.length
  if (t.reduced)
    return (
      <section className={cn("px-6 py-16 md:px-12", className)}>
        {heading}
        <ol className="mt-10 flex snap-x gap-10 overflow-x-auto border-t border-border pb-6">
          {items.map((item, i) => (
            <li key={i} className="w-[78vw] shrink-0 snap-start pt-8 md:w-[26rem]">
              <p className="font-display text-5xl tracking-tight text-primary md:text-7xl">{item.when}</p>
              <h3 className="mt-4 font-display text-2xl tracking-tight md:text-3xl">{item.title}</h3>
              {item.body ? <p className="mt-3 text-muted-foreground md:text-lg">{item.body}</p> : null}
            </li>
          ))}
        </ol>
      </section>
    )
  return (
    <LazyMotion features={domAnimation}>
      <section ref={ref} className={cn("relative", className)} style={{ height: `${Math.max(2, n) * 50 + 70}svh` }}>
        <div className="sticky top-0 flex h-svh flex-col justify-center overflow-hidden px-6 md:px-12">
          {heading ? <div className="mb-10 md:mb-14">{heading}</div> : null}
          <div className="relative">
            <span aria-hidden="true" className="absolute inset-x-0 top-[1.05rem] h-px bg-border" />
            <m.span aria-hidden="true" className="absolute inset-x-0 top-[1.05rem] h-[2px] origin-left -translate-y-px bg-primary" style={{ scaleX: fill }} />
            <m.ol ref={track} className="relative flex w-max" style={{ x }}>
              {items.map((item, i) => (
                <TimelineEntry key={i} item={item} i={i} n={n} p={scrollYProgress} />
              ))}
            </m.ol>
          </div>
        </div>
      </section>
    </LazyMotion>
  )
}

// ---------------------------------------------------------------- drawn line

/** A line that winds down a tall section (viewBox 0 0 1000 1400). */
export const DEFAULT_WINDING = "M500 0 C500 170 860 170 840 360 S170 520 180 720 S860 900 820 1080 S480 1250 500 1400"

/**
 * A line draws itself down the section as it scrolls, with a glowing head, connecting the steps or stories placed on
 * top of it (`children`). `d`: an SVG path in a 1000 x 1400 box (it stretches to the section). Reduced motion: the
 * whole line, drawn. Phones: the same.
 */
export function PathDraw({ children, className, d = DEFAULT_WINDING, width = 3 }: { children?: ReactNode; className?: string; d?: string; width?: number }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const probe = useRef<SVGPathElement>(null)
  const head = useRef<HTMLSpanElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.75", "end 0.65"] })
  const place = (v: number) => {
    const path = probe.current
    const dot = head.current
    if (!path || !dot) return
    const len = path.getTotalLength()
    const pt = path.getPointAtLength(clamp(v) * len)
    dot.style.left = `${pt.x / 10}%`
    dot.style.top = `${pt.y / 14}%`
    dot.style.opacity = v <= 0.002 || v >= 0.998 ? "0" : "1"
  }
  useMotionValueEvent(scrollYProgress, "change", (v) => !t.reduced && place(v))
  useEffect(() => {
    if (!t.reduced) place(scrollYProgress.get())
  }, [t.reduced, scrollYProgress])
  return (
    <LazyMotion features={domAnimation}>
      <section ref={ref} className={cn("relative isolate", className)}>
        <svg aria-hidden="true" viewBox="0 0 1000 1400" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 -z-10 h-full w-full overflow-visible">
          <path ref={probe} d={d} fill="none" stroke="hsl(var(--foreground))" strokeOpacity="0.1" strokeWidth={width} vectorEffect="non-scaling-stroke" strokeDasharray="2 10" strokeLinecap="round" />
          <m.path d={d} fill="none" stroke="hsl(var(--primary))" strokeWidth={width} vectorEffect="non-scaling-stroke" strokeLinecap="round" style={t.reduced ? undefined : { pathLength: scrollYProgress }} />
        </svg>
        {t.reduced ? null : (
          <span ref={head} aria-hidden="true" className="pointer-events-none absolute -z-10 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary opacity-0 shadow-[0_0_0_6px_hsl(var(--primary)/0.18),0_0_28px_6px_hsl(var(--primary)/0.55)]" />
        )}
        {children}
      </section>
    </LazyMotion>
  )
}

// ---------------------------------------------------------------- portal

/**
 * A wall in the page's colour with an arched doorway: scrolling flies through the doorway into the picture behind it.
 * Arriving at a hotel, a gallery, a venue, a new collection. `src`/`alt`: the place behind the door; `children`: the
 * headline on the wall; `after`: what reads once inside. Reduced motion: the wall with the open doorway, still.
 * Phones: the same, scroll driven. `slot`: the Pugi slot of the photo; with no photo (or a file that fails) and no
 * text only its hidden marker is left; with text the wall stays.
 */
type PortalZoomProps = { src?: string; slot?: string; alt: string; children?: ReactNode; after?: ReactNode; className?: string }

export function PortalZoom(props: PortalZoomProps) {
  const photo = useFxPhoto(props.src)
  // Nothing behind the door and nothing on the wall: only the marker, and no scene (its scroll target would never mount).
  if (!photo.shown && !props.children && !props.after) return <FxMissing slot={props.slot} src={props.src} />
  return <PortalScene {...props} photo={photo} />
}

function PortalScene({ src, slot, alt, children, after, className, photo }: PortalZoomProps & { photo: FxPhotoState }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })
  // Slow at first (the doorway grows), then the rush through it.
  const scale = useTransform(scrollYProgress, [0, 0.4, 0.65], [1, 2.6, 16], { clamp: true })
  const wall = useTransform(scrollYProgress, [0.45, 0.62], [1, 0])
  const pic = useTransform(scrollYProgress, [0, 0.7], [1.3, 1])
  const late = useTransform(scrollYProgress, [0.55, 0.7], [0, 1])
  const lateY = useTransform(late, [0, 1], [t.distance, 0])
  const still = t.reduced
  // The arch: 420 wide, 600 tall, a half-circle top, in a 1600 x 1000 box; the outer rect is far bigger than the screen.
  const arch = "M-4000 -4000 H5600 V5000 H-4000 Z M590 920 V530 A210 210 0 0 1 1010 530 V920 Z"
  return (
    <LazyMotion features={domAnimation}>
      <section ref={ref} className={cn("relative", still ? "h-svh" : "h-[230svh]", className)}>
        <div className="sticky top-0 isolate h-svh min-h-[30rem] overflow-hidden">
          {photo.shown ? (
            <m.img src={src} {...photoMark(slot)} onError={photo.failed} alt={alt} className="absolute inset-0 h-full w-full object-cover will-change-transform" style={still ? { scale: 1.1 } : { scale: pic }} />
          ) : (
            <FxMissing slot={slot} src={src} />
          )}
          <m.div className="absolute inset-0 will-change-transform" style={still ? undefined : { scale, opacity: wall, transformOrigin: "50% 72%" }}>
            <svg aria-hidden="true" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
              <path d={arch} fillRule="evenodd" fill="hsl(var(--background))" />
              <path d="M590 920 V530 A210 210 0 0 1 1010 530 V920" fill="none" stroke="hsl(var(--foreground))" strokeOpacity="0.16" strokeWidth="2" />
            </svg>
            {children ? <div className="absolute inset-x-0 top-[7%] px-6 text-center">{children}</div> : null}
          </m.div>
          {after ? (
            <m.div className="absolute inset-0 z-10 flex items-center justify-center bg-[radial-gradient(60%_50%_at_50%_50%,rgba(0,0,0,0.32),transparent)] px-6 text-center text-white" style={still ? { opacity: 0 } : { opacity: late, y: lateY }}>
              {after}
            </m.div>
          ) : null}
        </div>
      </section>
    </LazyMotion>
  )
}

// ---------------------------------------------------------------- depth gallery

function DepthItem({ img, i, n, cam, seed }: { img: { src: string; alt?: string }; i: number; n: number; cam: MotionValue<number>; seed: number }) {
  const rand = seeded(seed + i * 13)
  // Off the middle (where everything converges): left, right, upper and lower lanes in turn.
  const lane = i % 4
  const x = (lane === 0 ? -1 : lane === 1 ? 1 : lane === 2 ? -0.55 : 0.55) * (24 + rand() * 12)
  const y = (lane < 2 ? (rand() - 0.5) * 22 : lane === 2 ? -26 - rand() * 8 : 24 + rand() * 8)
  const z0 = -i * 520
  const z = useTransform(cam, (c) => z0 + c)
  // Far photos stay hidden (they would crowd the vanishing point); they appear as they come near and spread out.
  const opacity = useTransform(z, [-2300, -1500, 60, 420], [0, 1, 1, 0])
  void n
  return (
    <div className="absolute left-1/2 top-1/2 [transform-style:preserve-3d]" style={{ transform: `translate(calc(-50% + ${x}vw), calc(-50% + ${y}vh))` }}>
      <m.img src={img.src} alt={img.alt ?? ""} draggable={false} loading={i < 3 ? "eager" : "lazy"} decoding="async" className="w-[clamp(8rem,20vw,18rem)] rounded-2xl object-cover shadow-[0_30px_70px_-30px_rgba(0,0,0,0.5)] will-change-transform" style={{ z, opacity }} />
    </div>
  )
}

/**
 * Photos hang at different depths and the scroll carries the visitor forward through them, the near ones sliding past
 * the edges. A gallery, an interior studio, an exhibition. `images`: 6-12 photos; `children`: a title that stays at the
 * top while the photos pass behind it. Reduced motion: the layered picture, still. Phones: the same, narrower spread.
 */
export function DepthGallery({ images, children, className, seed = 5 }: { images: { src: string; alt?: string }[]; children?: ReactNode; className?: string; seed?: number }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const n = images.length
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })
  const span = n * 520
  const cam = useTransform(scrollYProgress, [0, 1], t.reduced ? [-200, -200] : [-200, span - 300])
  return (
    <LazyMotion features={domAnimation}>
      <section ref={ref} className={cn("relative", t.reduced ? "h-svh" : "", className)} style={t.reduced ? undefined : { height: `${Math.max(3, n) * 45 + 60}svh` }}>
        <div className="sticky top-0 h-svh overflow-hidden [perspective:900px]">
          <div className="absolute inset-0 [transform-style:preserve-3d]">
            {images.map((img, i) => (
              <DepthItem key={i} img={img} i={i} n={n} cam={cam} seed={seed} />
            ))}
          </div>
          {children ? (
            <m.div className="pointer-events-none absolute inset-x-0 top-0 z-10 px-6 pt-10 md:px-12 md:pt-14">
              {children}
            </m.div>
          ) : null}
        </div>
      </section>
    </LazyMotion>
  )
}

// ---------------------------------------------------------------- words on a curve

/** A gentle wave across a 1200 x 300 box. */
export const DEFAULT_WAVE = "M-40 210 C 180 60, 360 60, 600 170 S 1020 290, 1240 120"

/**
 * A line of words runs along a curve, sliding with the scroll and drifting on its own: a slogan between sections, an
 * opening line. `text`: one short line (it repeats along the curve); `d`: a path in a 1200 x 300 box. Screen readers
 * read the line once. Reduced motion: the words on the curve, still. Phones: the same, smaller.
 */
export function TextOnPath({ text, className, d = DEFAULT_WAVE, repeat = 4 }: { text: string; className?: string; d?: string; repeat?: number }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLDivElement>(null)
  const tp = useRef<SVGTextPathElement>(null)
  const on = useOnScreen(ref)
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] })
  // The words drift along the curve on their own: they settle where they are after the intro, as under reduced motion.
  useAutoMotion()
  // Only the drift settles: the words still slide with the visitor's scroll afterwards (their own movement).
  const drift = useRef(0)
  useEffect(() => {
    const el = tp.current
    if (!el) return
    const set = () => el.setAttribute("startOffset", `${(-6 - scrollYProgress.get() * 34 - drift.current).toFixed(3)}%`)
    set()
    if (t.reduced) return
    const unsubscribe = scrollYProgress.on("change", set)
    if (t.paused || !on) return unsubscribe
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      drift.current += ((now - last) / 1000) * 0.6
      last = now
      set()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      unsubscribe()
    }
  }, [t.paused, t.reduced, on, scrollYProgress])
  const line = Array.from({ length: repeat }, () => text).join("  ·  ")
  return (
    <div ref={ref} className={cn("relative w-full overflow-hidden", className)}>
      <p className="sr-only">{text}</p>
      <svg aria-hidden="true" viewBox="0 0 1200 300" className="block h-auto w-full overflow-visible">
        <path id={id} d={d} fill="none" />
        <text className="fill-current font-display" style={{ fontSize: 76, fontWeight: 700, letterSpacing: "-0.03em" }}>
          <textPath ref={tp} href={`#${id}`} startOffset="-6%">
            {line}
          </textPath>
        </text>
      </svg>
    </div>
  )
}

// ---------------------------------------------------------------- stripes

/**
 * A photo appears behind vertical stripes that lift one after another, then settles from a slight zoom: an editorial
 * entrance for a feature image. `stripes`: 4-8. Reduced motion: the photo. Phones: the same. `slot`: the Pugi slot of
 * the photo; with no photo (or a file that fails) only the hidden marker is left.
 */
type StripeRevealProps = { src?: string; slot?: string; alt: string; className?: string; stripes?: number }

export function StripeReveal(props: StripeRevealProps) {
  const photo = useFxPhoto(props.src)
  // The scene mounts with its photo, so its entrance watches a box that exists (a photo may come later).
  if (!photo.shown) return <FxMissing slot={props.slot} src={props.src} />
  return <StripeScene {...props} failed={photo.failed} />
}

function StripeScene({ src, slot, alt, className, stripes = 6, failed }: StripeRevealProps & { failed: () => void }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLDivElement>(null)
  const seen = useInView(ref, { once: true, margin: "0px 0px -12% 0px" })
  const go = seen || t.reduced
  return (
    <LazyMotion features={domAnimation}>
      <div ref={ref} className={cn("relative overflow-hidden", className)}>
        <m.img src={src} {...photoMark(slot)} onError={failed} alt={alt} loading="lazy" decoding="async" className="h-full w-full object-cover" initial={t.reduced ? false : { scale: 1.18 }} animate={go ? { scale: 1 } : undefined} transition={{ duration: t.slow * 2, ease: t.ease }} />
        {t.reduced ? null : (
          <div aria-hidden="true" className="absolute inset-0 flex">
            {Array.from({ length: stripes }, (_, i) => (
              <m.span key={i} className="h-full flex-1 origin-top bg-background" initial={{ scaleY: 1 }} animate={go ? { scaleY: 0 } : undefined} transition={{ duration: t.slow, ease: t.easeInOut, delay: 0.1 + i * t.stagger * 1.3 }} style={{ marginLeft: -0.5 }} />
            ))}
          </div>
        )}
      </div>
    </LazyMotion>
  )
}
