// Scroll-driven effects. All of them move with transform/opacity only, read the motion tokens,
// and turn into a plain, readable layout under reduced motion.
import { useEffect, useRef, useState, type ReactNode } from "react"
import { LazyMotion, domAnimation, m, useScroll, useSpring, useTransform, type MotionValue } from "motion/react"
import { srcSet } from "@/lib/img"
import { cn } from "@/lib/utils"
import { useMotionTokens } from "./motion"
import { FxMissing, photoMark, useFxPhoto } from "./photo"

function useWide(min = 768): boolean {
  const q = `(min-width: ${min}px)`
  const [wide, setWide] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(q).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(q)
    if (!mq) return
    const on = () => setWide(mq.matches)
    on()
    mq.addEventListener?.("change", on)
    return () => mq.removeEventListener?.("change", on)
  }, [q])
  return wide
}

/** A thin bar at the top shows how far the page is read. Hidden under reduced motion. */
export function ScrollProgress({ className }: { className?: string }) {
  const t = useMotionTokens()
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 200, damping: 30, restDelta: 0.001 })
  if (t.reduced) return null
  return (
    <LazyMotion features={domAnimation}>
      <m.div aria-hidden="true" className={cn("fixed inset-x-0 top-0 z-50 h-0.5 origin-left bg-primary", className)} style={{ scaleX }} />
    </LazyMotion>
  )
}

/**
 * Smooth, inertial page scrolling (Lenis, ~5 KB, loaded after first paint). Lively and bold sites
 * only; off on touch screens (native scrolling is better there) and under reduced motion.
 */
export function SmoothScroll() {
  const t = useMotionTokens()
  useEffect(() => {
    if (t.reduced || t.personality === "calm") return
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) return
    let stop = () => {}
    let cancelled = false
    import("lenis").then(({ default: Lenis }) => {
      if (cancelled) return
      const lenis = new Lenis({ duration: Math.max(0.8, t.slow * 1.2), anchors: true })
      let raf = 0
      const loop = (time: number) => {
        lenis.raf(time)
        raf = requestAnimationFrame(loop)
      }
      raf = requestAnimationFrame(loop)
      stop = () => {
        cancelAnimationFrame(raf)
        lenis.destroy()
      }
    })
    return () => {
      cancelled = true
      stop()
    }
  }, [t.reduced, t.personality, t.slow])
  return null
}

/**
 * Depth parallax: layers drift at different speeds as the section scrolls past. `depth` per layer
 * (0 = still, 1 = the most); the token --motion-parallax scales all of them. Phones: half the drift.
 */
export function ParallaxLayers({
  layers,
  className,
  children,
  progress,
}: {
  layers: { node: ReactNode; depth: number; className?: string }[]
  className?: string
  children?: ReactNode
  /** 0..1 from your own scroll (a pinned section's progress); default: the section's own pass through the screen. */
  progress?: MotionValue<number>
}) {
  const t = useMotionTokens()
  const wide = useWide()
  const ref = useRef<HTMLDivElement>(null)
  const own = useScroll({ target: ref, offset: ["start end", "end start"] }).scrollYProgress
  const scrollYProgress = progress ?? own
  const range = (wide ? 1 : 0.5) * t.parallax * 400
  return (
    <LazyMotion features={domAnimation}>
      <div ref={ref} className={cn("relative overflow-hidden", className)}>
        {layers.map((layer, i) => (
          <ParallaxLayer key={i} progress={scrollYProgress} shift={t.reduced ? 0 : range * layer.depth} className={layer.className}>
            {layer.node}
          </ParallaxLayer>
        ))}
        {/* The whole section, not a box the size of its content: a centred headline stays centred (it sat on the top edge). */}
        {children ? <div className="relative h-full">{children}</div> : null}
      </div>
    </LazyMotion>
  )
}

function ParallaxLayer({ progress, shift, className, children }: { progress: MotionValue<number>; shift: number; className?: string; children: ReactNode }) {
  const y = useTransform(progress, [0, 1], [shift, -shift])
  return (
    <m.div aria-hidden="true" className={cn("pointer-events-none absolute inset-0 will-change-transform", className)} style={{ y }}>
      {children}
    </m.div>
  )
}

/**
 * Signature hero: the photo fills the screen and, as the visitor scrolls, it zooms out into a framed
 * picture while the headline settles. Reduced motion: the framed picture, still. The scroll room is a quarter of a
 * screen (was 60%: a 700px empty band of page colour under the photo once it scrolled away, CEO 04.11). `slot`: the
 * Pugi slot of the photo; with no photo (or a file that fails) the stage and text stay and only the image goes.
 */
export function ZoomHero({ src, slot, alt, children, className, sizes = "100vw", width = 1536, height = 1024 }: { src?: string; slot?: string; alt: string; children?: ReactNode; className?: string; sizes?: string; width?: number; height?: number }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] })
  const scale = useTransform(scrollYProgress, [0, 1], [1.2, 0.9])
  const radius = useTransform(scrollYProgress, [0, 1], [0, 28])
  const opacity = useTransform(scrollYProgress, [0, 0.7], [1, 0.35])
  const photo = useFxPhoto(src)
  return (
    <LazyMotion features={domAnimation}>
      <section ref={ref} className={cn("relative h-[125svh]", className)}>
        <div className="sticky top-0 flex h-svh items-center justify-center overflow-hidden">
          {/* No photograph yet (or none came): the frame stays the page's dark ground, never a broken image. */}
          {/* The first-screen photo: eager, high priority, and the smaller copies for phones (srcset). These come before
              src: React writes attributes in order and the download starts at src. width/height only reserve the
              ratio; the frame's classes size it. */}
          {photo.shown ? <m.img
            loading="eager"
            decoding="async"
            {...({ fetchpriority: "high" } as Record<string, string>)}
            sizes={src && srcSet(src) ? sizes : undefined}
            srcSet={src ? srcSet(src) : undefined}
            src={src}
            {...photoMark(slot)}
            onError={photo.failed}
            alt={alt}
            width={width}
            height={height}
            className="absolute inset-0 h-full w-full object-cover will-change-transform"
            style={t.reduced ? { scale: 0.9, borderRadius: 28 } : { scale, borderRadius: radius }}
          /> : <><FxMissing slot={slot} src={src} /><div aria-hidden className="absolute inset-0 bg-neutral-900" /></>}
          {children ? (
            // The whole frame, never a box the size of its content: inside the centred flex frame a bare
            // `relative` box shrank to nothing, and a caption or headline in it fell into a one-letter column
            // over the middle of the photo (CEO 04.11, Beatles). Absolute children now place against the frame.
            <m.div className="absolute inset-0 z-10 flex items-center justify-center" style={t.reduced ? undefined : { opacity }}>
              {children}
            </m.div>
          ) : null}
        </div>
      </section>
    </LazyMotion>
  )
}

/**
 * A row of cards that moves sideways while the page scrolls down (gallery, menu, steps).
 * Phones and reduced motion: a native swipe row with snap points.
 */
export function HorizontalGallery({ children, className, label }: { children: ReactNode; className?: string; label: string }) {
  const t = useMotionTokens()
  const wide = useWide()
  if (!wide || t.reduced)
    return (
      <div role="region" aria-label={label} className={cn("flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 [&>*]:shrink-0 [&>*]:snap-start", className)}>
        {children}
      </div>
    )
  return <PinnedRow className={className} label={label}>{children}</PinnedRow>
}

function PinnedRow({ children, className, label }: { children: ReactNode; className?: string; label: string }) {
  const ref = useRef<HTMLElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [distance, setDistance] = useState(0)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })
  const x = useTransform(scrollYProgress, [0, 1], [0, -distance])
  useEffect(() => {
    const el = track.current
    const box = frame.current
    if (!el || !box) return
    // The clipping frame's own width, not the window's: the row may sit in a max-w container.
    const measure = () => setDistance(Math.max(0, el.scrollWidth - box.clientWidth))
    measure()
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : undefined
    ro?.observe(el)
    ro?.observe(box)
    window.addEventListener("resize", measure)
    return () => {
      ro?.disconnect()
      window.removeEventListener("resize", measure)
    }
  }, [])
  return (
    <LazyMotion features={domAnimation}>
      <section ref={ref} aria-label={label} className={cn("relative", className)} style={{ height: `calc(100svh + ${distance}px)` }}>
        <div ref={frame} className="sticky top-0 flex h-svh items-center overflow-hidden">
          <m.div ref={track} className="flex gap-6 px-6 will-change-transform [&>*]:shrink-0" style={{ x }}>
            {children}
          </m.div>
        </div>
      </section>
    </LazyMotion>
  )
}

/**
 * Signature story: the section pins while the visitor scrolls through its steps; the visual on one
 * side changes with the active step, a thin rail beside the numbered steps fills with the progress.
 * Phones and reduced motion: the steps stacked, each with its number and visual.
 */
export function PinnedSteps({ steps, className }: { steps: Step[]; className?: string }) {
  const t = useMotionTokens()
  const wide = useWide(1024)
  if (!wide || t.reduced)
    return (
      <div className={cn("space-y-12", className)}>
        {steps.map((s, i) => (
          <div key={i} className="grid gap-6">
            <div>{s.visual}</div>
            <div>
              <span className="font-mono text-xs tabular-nums tracking-widest text-primary">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-1 font-display text-2xl">{s.title}</h3>
              <div className="mt-2 text-muted-foreground">{s.body}</div>
            </div>
          </div>
        ))}
      </div>
    )
  return <PinnedStory steps={steps} className={className} />
}

type Step = { title: string; body: ReactNode; visual: ReactNode }

/**
 * The pinned section's scroll room: one screen for the frame plus about half a screen per step change,
 * so the steps fill it and no screen of it is ever empty (showcase 08.11: a 2,390 px pinned section that
 * was mostly an empty screen). 3 steps: 200svh; 5 steps: 300svh; never above 320svh.
 */
export function pinnedHeightSvh(steps: number): number {
  return Math.min(320, 100 + Math.max(1, steps - 1) * 50)
}

function PinnedStory({ steps, className }: { steps: Step[]; className?: string }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })
  const rail = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 })
  const [active, setActive] = useState(0)
  useEffect(() => scrollYProgress.on("change", (v) => setActive(Math.min(steps.length - 1, Math.max(0, Math.floor(v * steps.length))))), [scrollYProgress, steps.length])
  return (
    <LazyMotion features={domAnimation}>
      <section ref={ref} className={cn("relative", className)} style={{ height: `${pinnedHeightSvh(steps.length)}svh` }}>
        <div className="sticky top-0 grid h-svh grid-cols-2 items-center gap-12">
          <div className="relative pl-10">
            {/* The rail: a hairline track and its fill, the scroll progress through the whole story. */}
            <div aria-hidden="true" className="absolute bottom-1 left-0 top-1 w-px bg-border">
              <m.div className="absolute inset-0 origin-top bg-primary" style={{ scaleY: rail }} />
            </div>
            <ol className="space-y-10">
              {steps.map((s, i) => (
                <li key={i} aria-current={i === active ? "step" : undefined} className="relative transition-opacity" style={{ opacity: i === active ? 1 : 0.35, transitionDuration: `${t.base}s` }}>
                  <span
                    aria-hidden="true"
                    className={cn("absolute -left-10 top-2 h-2 w-2 -translate-x-1/2 rounded-full border transition-colors", i <= active ? "border-primary bg-primary" : "border-border bg-background")}
                    style={{ transitionDuration: `${t.base}s` }}
                  />
                  <span className="font-mono text-xs tabular-nums tracking-widest text-primary">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="mt-1 font-display text-3xl">{s.title}</h3>
                  <div className="mt-2 max-w-md text-muted-foreground">{s.body}</div>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative aspect-[4/5] w-full">
            {steps.map((s, i) => (
              <m.div
                key={i}
                aria-hidden={i !== active}
                {...(i !== active ? { inert: "" } : {})}
                className={cn("absolute inset-0", i !== active && "pointer-events-none")}
                initial={false}
                animate={{ opacity: i === active ? 1 : 0, scale: i === active ? 1 : 0.96, y: i === active ? 0 : t.distance }}
                transition={{ duration: t.base, ease: t.ease }}
              >
                {s.visual}
              </m.div>
            ))}
          </div>
        </div>
      </section>
    </LazyMotion>
  )
}
