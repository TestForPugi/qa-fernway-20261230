// First screens, second wave: a type mask over a living colour field, a liquid blob, a trail of photos, a split
// screen, a tilted stack, a kinetic photo grid, a cinematic letterbox and a flashlight. Each one keeps the headline as
// real text, reserves its box up front (no layout shift), starts its loops only on screen, and under reduced motion
// is a composed still picture. Pointer pieces are desktop polish; phones get the still or the scroll version.
import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react"
import { LazyMotion, domAnimation, m, useInView, useMotionValue, useScroll, useSpring, useTransform, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"
import { ScenePauseButton, useAutoMotion, useFilm, useFinePointer, useMotionTokens } from "./motion"
import { clamp, seeded, useOnScreen } from "./live"
import { FxMissing, photoMark, useFxPhoto, type FxPhotoState } from "./photo"

export interface FxPicture {
  src: string
  alt?: string
}

/** A slow, layered colour field in the palette (radial fields moved by transform; no blur filter, no canvas). */
function ColourField({ play, className }: { play: boolean; className?: string }) {
  return (
    <div aria-hidden="true" data-play={play || undefined} className={cn("fx-field absolute inset-0 overflow-hidden", className)}>
      <span className="fx-field-1" />
      <span className="fx-field-2" />
      <span className="fx-field-3" />
      <span className="fx-field-4" />
    </div>
  )
}

/**
 * One huge word is a window onto a living colour field; scrolling flies through the letters until the field fills the
 * screen. The opening of a studio, a festival, a fashion or beauty brand. `word`: one short word (3-8 letters) that is
 * also the page's h1; `children`: the subline and the button under it. Reduced motion: the word over a still field, no
 * fly-through. Phones: the same, scroll driven.
 */
export function TypeMaskHero({ word, children, className }: { word: string; children?: ReactNode; className?: string }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const on = useOnScreen(ref)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })
  // Slow at first (the word grows), then the rush through the letters.
  // The word holds its size for the first part of the scroll (it reads whole), then the rush through the letters.
  const scale = useTransform(scrollYProgress, [0, 0.35, 0.6, 1], [1, 1.06, 2, 8])
  const wall = useTransform(scrollYProgress, [0.4, 0.85], [1, 0])
  const copy = useTransform(scrollYProgress, [0, 0.3], [1, 0])
  const still = t.reduced
  useAutoMotion()
  // Fitted to the screen: the word spans at most 86% of the width and half the height, measured in its own face.
  const stage = useRef<HTMLDivElement>(null)
  const glyphs = useRef<HTMLSpanElement>(null)
  const [fit, setFit] = useState<number>()
  useEffect(() => {
    const box = stage.current
    const text = glyphs.current
    if (!box || !text) return
    const measure = () => {
      const probe = text.cloneNode(true) as HTMLSpanElement
      probe.style.cssText = "position:absolute;visibility:hidden;font-size:100px;left:0;top:0"
      box.appendChild(probe)
      const w = probe.getBoundingClientRect().width
      box.removeChild(probe)
      if (w > 0) setFit(Math.max(40, Math.min((box.clientWidth * 0.86 * 100) / w, box.clientHeight * 0.5)))
    }
    measure()
    document.fonts?.ready.then(measure).catch(() => {})
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : undefined
    ro?.observe(box)
    return () => ro?.disconnect()
  }, [word])
  const size = fit ? `${fit.toFixed(1)}px` : `clamp(3rem, ${Math.round(90 / Math.max(3, word.length))}vw, 18rem)`
  return (
    <LazyMotion features={domAnimation}>
      <section ref={ref} className={cn("relative", still ? "h-svh" : "h-[190svh]", className)}>
        <div ref={stage} className="sticky top-0 isolate h-svh min-h-[30rem] overflow-hidden">
          <ColourField play={on && !t.paused} />
          <h1 className="sr-only">{word}</h1>
          <m.div aria-hidden="true" className="fx-typemask absolute inset-0 flex items-center justify-center will-change-transform" style={still ? undefined : { scale, opacity: wall }}>
            <span ref={glyphs} className="select-none whitespace-nowrap font-display font-black leading-[0.8] tracking-[-0.06em]" style={{ fontSize: size }}>
              {word}
            </span>
          </m.div>
          {children ? (
            <m.div className="absolute inset-x-0 bottom-0 z-10 px-6 pb-10 md:px-12 md:pb-14" style={still ? undefined : { opacity: copy }}>
              {children}
            </m.div>
          ) : null}
        </div>
      </section>
    </LazyMotion>
  )
}

// ---------------------------------------------------------------- liquid blob

/** A closed, smooth path through `n` points on a wobbling circle (Catmull-Rom as cubic Bézier). */
function blobPath(time: number, layer: number, seed: number): string {
  const n = 9
  const rand = seeded(seed + layer * 31)
  const phase = Array.from({ length: n }, () => rand() * Math.PI * 2)
  const pts: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const r = 66 * (1 + 0.11 * Math.sin(time * 0.00042 + phase[i]!) + 0.06 * Math.sin(time * 0.00071 + i * 2.3 + layer))
    pts.push([100 + Math.cos(a) * r, 100 + Math.sin(a) * r])
  }
  let d = `M${pts[0]![0].toFixed(2)} ${pts[0]![1].toFixed(2)}`
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]!
    const p1 = pts[i]!
    const p2 = pts[(i + 1) % n]!
    const p3 = pts[(i + 2) % n]!
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0]!.toFixed(2)} ${c1[1]!.toFixed(2)} ${c2[0]!.toFixed(2)} ${c2[1]!.toFixed(2)} ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`
  }
  return `${d}Z`
}

/**
 * A glossy liquid shape in the brand colours that slowly changes form: the object beside a hero headline, or behind a
 * product photo. Sized by its box (`className`, square). `label` makes it an image for screen readers (default: hidden,
 * decoration). Reduced motion: one composed still shape. Phones: the same, smaller.
 */
export function BlobMorph({ className, label, seed = 3, speed = 1 }: { className?: string; label?: string; seed?: number; speed?: number }) {
  const t = useMotionTokens()
  const ref = useRef<SVGSVGElement>(null)
  const on = useOnScreen(ref)
  const back = useRef<SVGPathElement>(null)
  const front = useRef<SVGPathElement>(null)
  const shine = useRef<SVGPathElement>(null)
  const clock = useRef(12000)
  const id = useId().replace(/[^a-zA-Z0-9]/g, "")
  const k = speed * (t.personality === "calm" ? 0.6 : t.personality === "bold" ? 1.4 : 1)
  useAutoMotion()
  useEffect(() => {
    const draw = () => {
      const c = clock.current
      back.current?.setAttribute("d", blobPath(c * 0.8 + 3000, 1, seed))
      front.current?.setAttribute("d", blobPath(c, 0, seed))
      shine.current?.setAttribute("d", blobPath(c * 1.2 + 900, 2, seed))
    }
    draw()
    if (t.paused || !on) return
    let raf = 0
    let last = performance.now()
    const tick = (now: number) => {
      clock.current += Math.min(64, now - last) * k
      last = now
      draw()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [t.paused, on, k, seed])
  const first = blobPath(12000, 0, seed)
  return (
    <svg ref={ref} viewBox="-10 -10 220 220" className={cn("aspect-square w-full overflow-visible", className)} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <linearGradient id={`${id}f`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="hsl(var(--primary))" />
          <stop offset="0.55" stopColor="hsl(var(--accent))" />
          <stop offset="1" stopColor="hsl(var(--secondary))" />
        </linearGradient>
        <radialGradient id={`${id}s`} cx="0.32" cy="0.26" r="0.55">
          <stop offset="0" stopColor="white" stopOpacity="0.75" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}d`} cx="0.7" cy="0.8" r="0.6">
          <stop offset="0" stopColor="hsl(var(--foreground))" stopOpacity="0.32" />
          <stop offset="1" stopColor="hsl(var(--foreground))" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="100" cy="196" rx="62" ry="7" fill="hsl(var(--foreground))" opacity="0.12" />
      <path ref={back} d={blobPath(12000 * 0.8 + 3000, 1, seed)} fill="hsl(var(--primary))" opacity="0.22" transform="translate(100 100) scale(1.14) translate(-100 -100)" />
      <path ref={front} d={first} fill={`url(#${id}f)`} />
      <path d={first} fill={`url(#${id}d)`} />
      <path ref={shine} d={blobPath(12000 * 1.2 + 900, 2, seed)} fill={`url(#${id}s)`} transform="translate(100 100) scale(0.62) translate(-112 -118)" />
    </svg>
  )
}

// ---------------------------------------------------------------- image trail

/** Where the still trail sits (fractions of the section), oldest first. */
const TRAIL_STILL = [
  { x: 0.16, y: 0.72, r: -9, o: 0.35 },
  { x: 0.3, y: 0.58, r: 6, o: 0.55 },
  { x: 0.46, y: 0.5, r: -4, o: 0.75 },
  { x: 0.63, y: 0.42, r: 7, o: 0.9 },
  { x: 0.8, y: 0.3, r: -5, o: 1 },
]

/**
 * Moving the pointer over the hero leaves a trail of photos that pop in and fade away: a photographer, a studio, a
 * shop with strong pictures. `images`: 5-10 photos (portrait works best); `children`: the headline, centred above the
 * trail. Before the first move (and on phones, and under reduced motion) the photos rest in a composed arc.
 */
export function ImageTrail({ images, children, className, step = 90 }: { images: FxPicture[]; children?: ReactNode; className?: string; step?: number }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  // The composed arc stays until the trail has a few photos of its own.
  const [moved, setMoved] = useState(false)
  useEffect(() => {
    const el = ref.current
    const box = layer.current
    if (!el || !box || t.reduced || !fine || images.length === 0) return
    const pool = Array.from(box.children) as HTMLElement[]
    let k = 0
    let z = 1
    let lastX = Number.NaN
    let lastY = Number.NaN
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = e.clientX - r.left
      const y = e.clientY - r.top
      if (!Number.isNaN(lastX) && Math.hypot(x - lastX, y - lastY) < step) return
      lastX = x
      lastY = y
      if (k >= 4) setMoved(true)
      const item = pool[k++ % pool.length]
      if (!item) return
      item.style.zIndex = String(z++)
      const rot = ((k * 37) % 15) - 7
      const at = (s: number, dy = 0) => `translate3d(${x}px, ${y + dy}px, 0) translate(-50%, -50%) rotate(${rot}deg) scale(${s})`
      item.animate(
        [
          { transform: at(0.55), opacity: 0 },
          { transform: at(1), opacity: 1, offset: 0.14 },
          { transform: at(0.96), opacity: 1, offset: 0.62 },
          { transform: at(0.82, 24), opacity: 0 },
        ],
        { duration: 1500, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" },
      )
    }
    el.addEventListener("pointermove", onMove, { passive: true })
    return () => el.removeEventListener("pointermove", onMove)
  }, [t.reduced, fine, images.length, step])
  const card = "absolute left-0 top-0 aspect-[4/5] w-[clamp(7.5rem,17vw,15rem)] overflow-hidden rounded-xl shadow-[0_24px_60px_-24px_rgba(0,0,0,0.45)]"
  return (
    <section ref={ref} className={cn("relative isolate flex min-h-svh items-center justify-center overflow-hidden", className)}>
      <div aria-hidden="true" className={cn("absolute inset-0 transition-opacity duration-700", moved ? "opacity-0" : "opacity-100")}>
        {TRAIL_STILL.map((p, i) => {
          const img = images[i % Math.max(1, images.length)]
          return img ? (
            <div key={i} className={card} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, transform: `translate(-50%, -50%) rotate(${p.r}deg)`, opacity: p.o }}>
              <img src={img.src} alt="" className="h-full w-full object-cover" draggable={false} />
            </div>
          ) : null
        })}
      </div>
      <div ref={layer} aria-hidden="true" className="pointer-events-none absolute inset-0">
        {images.slice(0, 10).map((img, i) => (
          <div key={i} className={card} style={{ opacity: 0 }}>
            <img src={img.src} alt="" className="h-full w-full object-cover" draggable={false} />
          </div>
        ))}
      </div>
      <div className="pointer-events-none relative z-[100] px-6 text-center [&_a]:pointer-events-auto [&_button]:pointer-events-auto">{children}</div>
    </section>
  )
}

// ---------------------------------------------------------------- split screen

/**
 * Two halves wipe in from opposite edges: the photo on one side settles from a slow zoom, the copy on a solid ground on
 * the other; scrolling past drifts the halves apart a little. A launch, a hotel, an architect. `media`: an <img> or a
 * <video> filling its half; `children`: the copy; `flip` puts the photo on the left. Reduced motion: both halves at
 * rest. Phones: the photo above the copy.
 */
export function SplitScreen({ media, children, className, flip = false }: { media: ReactNode; children: ReactNode; className?: string; flip?: boolean }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const seen = useInView(ref, { once: true, margin: "0px 0px -15% 0px" })
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] })
  const up = useTransform(scrollYProgress, [0, 1], [0, -t.distance * 2.5])
  const down = useTransform(scrollYProgress, [0, 1], [0, t.distance * 2.5])
  const go = seen || t.reduced
  const ease = t.easeInOut
  return (
    <LazyMotion features={domAnimation}>
      <section ref={ref} className={cn("grid min-h-svh grid-rows-[minmax(16rem,52svh)_auto] overflow-hidden md:grid-cols-2 md:grid-rows-1", className)}>
        <m.div
          className={cn("relative overflow-hidden", flip ? "md:order-1" : "md:order-2")}
          initial={t.reduced ? false : { clipPath: "inset(100% 0% 0% 0%)" }}
          animate={go ? { clipPath: "inset(0% 0% 0% 0%)" } : undefined}
          transition={{ duration: t.slow * 1.3, ease }}
          style={t.reduced ? undefined : { y: down }}
        >
          <m.div className="absolute inset-0 [&>img]:h-full [&>img]:w-full [&>img]:object-cover [&>video]:h-full [&>video]:w-full [&>video]:object-cover" initial={t.reduced ? false : { scale: 1.25 }} animate={go ? { scale: 1 } : undefined} transition={{ duration: t.slow * 2.4, ease: t.ease }}>
            {media}
          </m.div>
        </m.div>
        <m.div
          className={cn("relative flex flex-col justify-center bg-foreground px-6 py-14 text-background md:px-14", flip ? "md:order-2" : "md:order-1")}
          initial={t.reduced ? false : { clipPath: "inset(0% 0% 100% 0%)" }}
          animate={go ? { clipPath: "inset(0% 0% 0% 0%)" } : undefined}
          transition={{ duration: t.slow * 1.3, ease }}
          style={t.reduced ? undefined : { y: up }}
        >
          <m.div initial={t.reduced ? false : { opacity: 0, y: t.distance }} animate={go ? { opacity: 1, y: 0 } : undefined} transition={{ duration: t.slow, ease: t.ease, delay: t.slow * 0.7 }}>
            {children}
          </m.div>
        </m.div>
      </section>
    </LazyMotion>
  )
}

// ---------------------------------------------------------------- tilted stack

function StackLayer({ i, n, spread, children }: { i: number; n: number; spread: MotionValue<number>; children: ReactNode }) {
  const z = useTransform(spread, (s) => (i - (n - 1) / 2) * s)
  return (
    <m.div className="fx-stack-layer absolute inset-0 overflow-hidden rounded-2xl border border-border/60 bg-card" style={{ z, zIndex: i }}>
      {children}
    </m.div>
  )
}

/**
 * Three to five product screens or cards lie in a tilted stack; the pointer turns the stack and fans the layers apart,
 * and it breathes gently on its own. The object beside a SaaS or app headline. `items`: the layers, back first (each
 * fills a 4:3 card); `label`: what it shows. Reduced motion: the stack, still and fanned. Phones: the stack fans as it
 * scrolls into view, no pointer.
 */
export function TiltStack({ items, label, className }: { items: ReactNode[]; label: string; className?: string }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLDivElement>(null)
  const on = useOnScreen(ref)
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const fan = useMotionValue(0)
  const srx = useSpring(rx, { stiffness: 90, damping: 18 })
  const sry = useSpring(ry, { stiffness: 90, damping: 18 })
  const sfan = useSpring(fan, { stiffness: 80, damping: 16 })
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] })
  const base = t.reduced ? 70 : 46
  useAutoMotion()
  const spread = useTransform([sfan, scrollYProgress] as MotionValue<number>[], (v: number[]) => base + (fine ? v[0]! : clamp(v[1]! * 1.2)) * 46)
  const rotateX = useTransform(srx, (v) => 50 + v)
  const rotateZ = useTransform(sry, (v) => -32 + v)
  const move = (e: ReactPointerEvent) => {
    if (!fine || t.reduced) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    rx.set(-y * 14)
    ry.set(x * 16)
    fan.set(1)
  }
  const leave = () => {
    rx.set(0)
    ry.set(0)
    fan.set(0)
  }
  return (
    <LazyMotion features={domAnimation}>
      <div ref={ref} role="img" aria-label={label} onPointerMove={move} onPointerLeave={leave} className={cn("relative flex aspect-square w-full items-center justify-center [perspective:1800px]", className)}>
        <div data-play={(on && !t.reduced) || undefined} className="fx-stack-sway relative aspect-[4/3] w-[80%] [transform-style:preserve-3d]">
          <m.div className="absolute inset-0 [transform-style:preserve-3d]" style={{ rotateX, rotateZ }}>
            {items.map((node, i) => (
              <StackLayer key={i} i={i} n={items.length} spread={spread}>
                {node}
              </StackLayer>
            ))}
          </m.div>
        </div>
      </div>
    </LazyMotion>
  )
}

// ---------------------------------------------------------------- kinetic grid

/**
 * A tilted wall of photos in columns that drift up and down at different speeds behind a centred headline: a menu of
 * dishes, a portfolio, an event's moments. `images`: 6-15 photos; `children`: the headline and button (a soft ground
 * keeps them readable). Reduced motion: the wall, still. Phones: three columns.
 */
export function KineticGrid({ images, children, className, seconds = 46 }: { images: FxPicture[]; children?: ReactNode; className?: string; seconds?: number }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const on = useOnScreen(ref)
  useAutoMotion()
  const cols = 5
  const columns = Array.from({ length: cols }, (_, c) => Array.from({ length: 4 }, (_, r) => images[(c * 3 + r * 2) % Math.max(1, images.length)]).filter(Boolean) as FxPicture[])
  return (
    <section ref={ref} className={cn("relative isolate flex min-h-svh items-center justify-center overflow-hidden", className)}>
      <div aria-hidden="true" data-play={(on && !t.paused) || undefined} className="fx-kgrid absolute -inset-[20%] grid rotate-[-9deg] grid-cols-3 gap-3 md:grid-cols-5 md:gap-4">
        {columns.map((col, c) => (
          <div key={c} className={cn("overflow-hidden", c >= 3 && "hidden md:block")}>
            <div className="fx-kgrid-col flex flex-col gap-3 md:gap-4" data-reverse={c % 2 === 1 || undefined} style={{ animationDuration: `${seconds * (0.8 + c * 0.13)}s`, marginTop: `${-(c % 3) * 12}%` } as CSSProperties}>
              {[...col, ...col].map((img, r) => (
                <img key={r} src={img.src} alt="" draggable={false} className="aspect-[3/4] w-full rounded-xl object-cover" loading={r < 3 ? "eager" : "lazy"} decoding="async" />
              ))}
            </div>
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="absolute inset-0" style={{ background: "radial-gradient(60% 55% at 50% 50%, hsl(var(--background) / 0.94), hsl(var(--background) / 0.7) 55%, hsl(var(--background) / 0.15))" }} />
      <div className="relative z-10 px-6 text-center">{children}</div>
    </section>
  )
}

// ---------------------------------------------------------------- letterbox

/**
 * A film opening: the picture appears through a thin slit that opens to a wide cinematic frame while the shot slowly
 * settles; the title fades in on the black bars' cue. A film festival, a hotel, a car, a premium service. `src`/`alt`:
 * the still (or `video`); `caption`: a small line in the lower bar. Reduced motion: the open frame, still.
 * Phones: the same, with thinner bars. `slot`: the Pugi slot of the still; with no photo (or a file that fails) the
 * dark frame and the title stay and only the picture goes.
 */
type LetterboxRevealProps = { src?: string; slot?: string; video?: string; alt: string; caption?: ReactNode; children?: ReactNode; className?: string; /** Responsive copies of the still (`srcSet(src)`), so a phone loads a small one. */ srcSet?: string; sizes?: string }

export function LetterboxReveal(props: LetterboxRevealProps) {
  const photo = useFxPhoto(props.src)
  // No still, no film and no title: only the marker, never a screen of black bars.
  if (!props.video && !photo.shown && !props.children && !props.caption) return <FxMissing slot={props.slot} src={props.src} />
  return <LetterboxScene {...props} photo={photo} />
}

function LetterboxScene({ src, srcSet, sizes, slot, video, alt, caption, children, className, photo }: LetterboxRevealProps & { photo: FxPhotoState }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const seen = useInView(ref, { once: true })
  const go = seen || t.reduced
  // The slow push-in settles with the intro; a film loop keeps playing and carries its own pause button.
  useAutoMotion()
  const film = useFilm(video)
  const bar = 0.24
  const ease = t.easeInOut
  const dur = t.slow * 1.8
  return (
    <LazyMotion features={domAnimation}>
      <section ref={ref} className={cn("relative isolate flex h-svh min-h-[30rem] items-center justify-center overflow-hidden bg-[#09090c] text-white", className)}>
        <div className={cn("absolute inset-0", go && !t.reduced && "fx-kenburns")}>
          {video ? (
            <video ref={film.ref} data-fx-own="" className="h-full w-full object-cover" src={video} poster={src} muted loop playsInline autoPlay={!film.pause.still} preload="metadata" aria-label={alt} />
          ) : (
            photo.shown ? <img className="h-full w-full object-cover" src={src} srcSet={srcSet} sizes={srcSet ? (sizes ?? "100vw") : undefined} {...photoMark(slot)} onError={photo.failed} alt={alt} fetchPriority="high" loading="eager" /> : <FxMissing slot={slot} src={src} />
          )}
        </div>
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(80%_60%_at_50%_50%,rgba(0,0,0,0.05),rgba(0,0,0,0.45))]" />
        <m.div aria-hidden="true" className="absolute inset-x-0 top-0 h-1/2 origin-top bg-[#09090c]" initial={t.reduced ? false : { scaleY: 1 }} animate={go ? { scaleY: bar } : undefined} transition={{ duration: dur, ease, delay: 0.15 }} style={t.reduced ? { scaleY: bar } : undefined} />
        <m.div className="absolute inset-x-0 bottom-0 flex h-1/2 origin-bottom items-end bg-[#09090c]" initial={t.reduced ? false : { scaleY: 1 }} animate={go ? { scaleY: bar } : undefined} transition={{ duration: dur, ease, delay: 0.15 }} style={t.reduced ? { scaleY: bar } : undefined} />
        {caption ? (
          <m.p className="absolute inset-x-0 bottom-[3.5%] z-10 px-6 text-center text-[0.7rem] font-medium uppercase tracking-[0.32em] text-white/70 md:text-xs" initial={t.reduced ? false : { opacity: 0 }} animate={go ? { opacity: 1 } : undefined} transition={{ duration: t.slow, delay: dur * 0.85 }}>
            {caption}
          </m.p>
        ) : null}
        <m.div className="relative z-10 px-6 text-center" initial={t.reduced ? false : { opacity: 0, y: t.distance }} animate={go ? { opacity: 1, y: 0 } : undefined} transition={{ duration: t.slow * 1.2, ease: t.ease, delay: dur * 0.6 }}>
          {children}
        </m.div>
        {video ? <ScenePauseButton pause={film.pause} /> : null}
      </section>
    </LazyMotion>
  )
}

// ---------------------------------------------------------------- flashlight

/**
 * The hero is dark; a soft circle of light follows the pointer and shows the picture underneath. A night venue, a
 * whisky bar, an escape room, a cinema. `src`/`alt`: the picture; `children`: the copy (light text). Phones: the light
 * drifts slowly by itself while the hero is on screen. Reduced motion: one still, wider pool of light. `slot`: the Pugi
 * slot of the picture; with no photo (or a file that fails) the dark hero and its copy stay and only the picture goes.
 */
type FlashlightRevealProps = { src?: string; slot?: string; alt: string; children?: ReactNode; className?: string; radius?: number }

export function FlashlightReveal(props: FlashlightRevealProps) {
  const photo = useFxPhoto(props.src)
  // No picture and no copy: only the marker, never an empty dark screen.
  if (!photo.shown && !props.children) return <FxMissing slot={props.slot} src={props.src} />
  return <FlashlightScene {...props} photo={photo} />
}

function FlashlightScene({ src, slot, alt, children, className, radius = 220, photo }: FlashlightRevealProps & { photo: FxPhotoState }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLElement>(null)
  const on = useOnScreen(ref)
  // The light wanders by itself when no pointer moves it: that wander settles with the rest after the intro (the
  // light then rests where it is and still follows the pointer); under reduced motion it rests as one wider pool.
  useAutoMotion()
  const wanderRef = useRef(!t.paused)
  wanderRef.current = !t.paused
  useEffect(() => {
    const el = ref.current
    if (!el || t.reduced) return
    let raf = 0
    let tx = 0.64
    let ty = 0.44
    let x = tx
    let y = ty
    let lastMove = Number.NEGATIVE_INFINITY
    const start = performance.now()
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      tx = (e.clientX - r.left) / r.width
      ty = (e.clientY - r.top) / r.height
      lastMove = performance.now()
    }
    const tick = (now: number) => {
      // No pointer for a while (or a phone): the light wanders on a slow figure eight over the picture.
      if (now - lastMove > 2500 || !fine) {
        if (wanderRef.current) {
          const s = (now - start) / 1000
          tx = 0.5 + 0.22 * Math.sin(s * 0.45 + 0.9)
          ty = 0.47 + 0.16 * Math.sin(s * 0.9)
        } else {
          // Settled with no pointer: the light stops where it is shown now (no easing on past the intro).
          tx = x
          ty = y
        }
      }
      x += (tx - x) * 0.09
      y += (ty - y) * 0.09
      el.style.setProperty("--fx-lx", `${(x * 100).toFixed(2)}%`)
      el.style.setProperty("--fx-ly", `${(y * 100).toFixed(2)}%`)
      raf = requestAnimationFrame(tick)
    }
    if (on) raf = requestAnimationFrame(tick)
    if (fine) el.addEventListener("pointermove", onMove, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener("pointermove", onMove)
    }
  }, [t.reduced, fine, on])
  const r = t.reduced ? radius * 1.6 : radius
  return (
    <section
      ref={ref}
      className={cn("relative isolate flex min-h-svh items-center overflow-hidden bg-[#07070a] text-white", className)}
      style={{ "--fx-lx": "64%", "--fx-ly": "44%" } as CSSProperties}
    >
      {photo.shown ? <img src={src} {...photoMark(slot)} onError={photo.failed} alt={alt} fetchPriority="high" loading="eager" decoding="async" className="absolute inset-0 h-full w-full object-cover" /> : <FxMissing slot={slot} src={src} />}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{ background: `radial-gradient(circle ${r}px at var(--fx-lx) var(--fx-ly), rgba(7,7,10,0) 0%, rgba(7,7,10,0.18) 45%, rgba(7,7,10,0.9) 100%)` }}
      />
      <div className="relative z-10 w-full">{children}</div>
    </section>
  )
}
