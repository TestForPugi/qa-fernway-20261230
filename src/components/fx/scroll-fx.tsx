// More scroll-driven moments. Transform, opacity and clip-path only; the boxes are reserved up front (no layout shift);
// under reduced motion each one is a plain, still picture or line.
import { useRef, type ReactNode } from "react"
import {
  LazyMotion,
  domAnimation,
  m,
  useAnimationFrame,
  useMotionTemplate,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  useInView,
} from "motion/react"
import { cn } from "@/lib/utils"
import { ScenePauseButton, useAutoMotion, useFilm, useMotionTokens } from "./motion"
import { FxMissing, photoMark, useFxPhoto, type FxPhotoState } from "./photo"

/**
 * A framed photo or video grows to full bleed as it scrolls in: the frame's inset and corner radius open up while the
 * picture settles. The product film or the signature photo after the hero. Reduced motion: full-bleed and still.
 * Phones: the same, a smaller starting inset. `slot`: the Pugi slot of the photo; with no photo and no video only its
 * hidden marker is left (with `children`, the frame stays for them).
 */
type ExpandOnScrollProps = {
  src?: string
  slot?: string
  video?: string
  alt?: string
  className?: string
  children?: ReactNode
}

export function ExpandOnScroll(props: ExpandOnScrollProps) {
  const photo = useFxPhoto(props.src)
  // Nothing to frame: only the marker, and no scene (its scroll target would never mount).
  if (!props.video && !photo.shown && !props.children) return <FxMissing slot={props.slot} src={props.src} />
  return <ExpandScene {...props} photo={photo} />
}

function ExpandScene({ src, slot, video, alt = "", className, children, photo }: ExpandOnScrollProps & { photo: FxPhotoState }) {
  const t = useMotionTokens()
  // A film keeps playing and carries its own pause button (no page-wide one).
  const film = useFilm(video)
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.15"] })
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.001 })
  const insetX = useTransform(p, [0, 1], [12, 0])
  const insetY = useTransform(p, [0, 1], [8, 0])
  const radius = useTransform(p, [0, 1], [28, 0])
  const scale = useTransform(p, [0, 1], [1.12, 1])
  const clip = useMotionTemplate`inset(${insetY}% ${insetX}% round ${radius}px)`
  const media = video ? (
    <video ref={film.ref} data-fx-own="" className="absolute inset-0 h-full w-full object-cover" src={video} poster={src} muted loop playsInline autoPlay={!film.pause.still} preload="metadata" aria-label={alt || undefined} />
  ) : photo.shown ? (
    <img className="absolute inset-0 h-full w-full object-cover" src={src} {...photoMark(slot)} onError={photo.failed} alt={alt} loading="lazy" decoding="async" />
  ) : (
    <>
      <FxMissing slot={slot} src={src} />
      <div aria-hidden="true" className="absolute inset-0 bg-muted" />
    </>
  )
  if (t.reduced)
    return (
      <div ref={ref} className={cn("relative h-[80svh] overflow-hidden", className)}>
        {media}
        {children ? <div className="absolute inset-0 z-10">{children}</div> : null}
      </div>
    )
  return (
    <LazyMotion features={domAnimation}>
      <div ref={ref} className={cn("relative h-[80svh]", className)}>
        <m.div className="absolute inset-0 overflow-hidden will-change-[clip-path]" style={{ clipPath: clip }}>
          <m.div className="absolute inset-0 will-change-transform" style={{ scale }}>
            {media}
          </m.div>
          {children ? <div className="absolute inset-0 z-10">{children}</div> : null}
        </m.div>
        {video ? <ScenePauseButton pause={film.pause} /> : null}
      </div>
    </LazyMotion>
  )
}

function wrap(min: number, max: number, v: number) {
  const range = max - min
  return ((((v - min) % range) + range) % range) + min
}

/**
 * Huge words run sideways; scrolling speeds them up (either way) and skews them a little with the speed, then they settle
 * back to a slow drift. A loud divider between sections on bold brands. Reduced motion: one still line. Phones: the same,
 * smaller type (size it with className).
 */
export function VelocityMarquee({ text, className, speed = 3, reverse = false }: { text: string; className?: string; speed?: number; reverse?: boolean }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLDivElement>(null)
  const visible = useInView(ref)
  const base = useMotionValue(0)
  const { scrollY } = useScroll()
  const velocity = useVelocity(scrollY)
  const smooth = useSpring(velocity, { damping: 50, stiffness: 400 })
  const factor = useTransform(smooth, [-1500, 0, 1500], [-4, 0, 4], { clamp: false })
  const skew = useTransform(smooth, [-2000, 0, 2000], [8, 0, -8])
  const x = useTransform(base, (v) => `${wrap(-50, 0, v)}%`)
  const dir = useRef(reverse ? 1 : -1)
  // It drifts on its own between scrolls: it settles where it is after the intro (the scroll still leans it).
  useAutoMotion()
  useAnimationFrame((_, delta) => {
    if (!visible) return
    const f = factor.get()
    if (f < 0) dir.current = reverse ? -1 : 1
    if (f > 0) dir.current = reverse ? 1 : -1
    // Settled: only the scroll moves it (the visitor's own movement); the drift of its own has stopped.
    const pace = t.reduced ? 0 : t.paused ? Math.abs(f) : 1 + Math.abs(f)
    if (pace > 0) base.set(base.get() + dir.current * speed * (delta / 1000) * pace)
  })
  if (t.reduced)
    return (
      <div className={cn("overflow-hidden whitespace-nowrap font-display leading-none", className)}>
        <span>{text}</span>
      </div>
    )
  return (
    <LazyMotion features={domAnimation}>
      <div ref={ref} className={cn("overflow-hidden whitespace-nowrap font-display leading-none", className)} aria-label={text} role="img">
        <m.div aria-hidden="true" className="flex w-max will-change-transform" style={{ x, skewX: skew }}>
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="pr-[0.5em]">
              {text}
              <span className="px-[0.35em] text-primary">·</span>
            </span>
          ))}
        </m.div>
      </div>
    </LazyMotion>
  )
}

/**
 * A photo drifts inside its frame as the page scrolls (slightly enlarged so the edges never show). Pass width and height
 * (or an aspect class) to reserve the box. Reduced motion: the photo, still. Phones: half the drift. `slot`: the Pugi
 * slot of the photo; with no photo (or a file that fails) only the hidden marker is left.
 */
type ParallaxImageProps = { src?: string; slot?: string; alt: string; className?: string; width?: number; height?: number; amount?: number }

export function ParallaxImage(props: ParallaxImageProps) {
  const photo = useFxPhoto(props.src)
  if (!photo.shown) return <FxMissing slot={props.slot} src={props.src} />
  return <ParallaxFrame {...props} failed={photo.failed} />
}

function ParallaxFrame({ src, slot, alt, className, width, height, amount = 1, failed }: ParallaxImageProps & { failed: () => void }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] })
  const shift = 6 * amount * (typeof window !== "undefined" && window.innerWidth < 768 ? 0.5 : 1)
  const y = useTransform(scrollYProgress, [0, 1], [`-${shift}%`, `${shift}%`])
  return (
    <LazyMotion features={domAnimation}>
      <div ref={ref} className={cn("relative overflow-hidden", className)} style={width && height ? { aspectRatio: `${width} / ${height}` } : undefined}>
        {/* loading/decoding before src: React writes attributes in order and the download starts at src. */}
        <m.img
          loading="lazy"
          decoding="async"
          src={src}
          {...photoMark(slot)}
          onError={failed}
          alt={alt}
          width={width}
          height={height}
          className="absolute inset-0 h-full w-full object-cover will-change-transform"
          style={t.reduced ? undefined : { y, scale: 1.15 }}
        />
      </div>
    </LazyMotion>
  )
}

/**
 * A sticky scene where a circle opens from the centre over the next picture as the visitor scrolls: before and after,
 * day and night, raw and finished. Reduced motion: the second picture, still. Phones: the same scene. `slot`/`toSlot`:
 * the Pugi slots of the two photos; with only one of them it is shown still, with neither only the hidden markers are
 * left (with `children`, the scene stays for them).
 */
type CircleRevealProps = { from?: string; to?: string; slot?: string; toSlot?: string; alt: string; toAlt?: string; className?: string; children?: ReactNode }

export function CircleReveal(props: CircleRevealProps) {
  const a = useFxPhoto(props.from)
  const b = useFxPhoto(props.to)
  if (!a.shown && !b.shown && !props.children)
    return (
      <>
        <FxMissing slot={props.slot} src={props.from} />
        <FxMissing slot={props.toSlot} src={props.to} />
      </>
    )
  return <CircleScene {...props} a={a} b={b} />
}

function CircleScene({ from, to, slot, toSlot, alt, toAlt, className, children, a, b }: CircleRevealProps & { a: FxPhotoState; b: FxPhotoState }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })
  const r = useTransform(scrollYProgress, [0.08, 0.85], [0, 75])
  const clip = useMotionTemplate`circle(${r}% at 50% 50%)`
  const zoom = useTransform(scrollYProgress, [0, 1], [1, 1.08])
  const missing = (
    <>
      {a.shown ? null : <FxMissing slot={slot} src={from} />}
      {b.shown ? null : <FxMissing slot={toSlot} src={to} />}
    </>
  )
  if (t.reduced || !a.shown || !b.shown) {
    // Reduced motion, or one picture of the two: that one, still.
    const still = b.shown ? { src: to, alt: toAlt ?? alt, slot: toSlot, failed: b.failed } : a.shown ? { src: from, alt, slot, failed: a.failed } : undefined
    return (
      <section ref={ref} className={cn("relative h-svh overflow-hidden", className)}>
        {still ? <img src={still.src} {...photoMark(still.slot)} onError={still.failed} alt={still.alt} className="absolute inset-0 h-full w-full object-cover" loading="lazy" decoding="async" /> : null}
        {missing}
        {children ? <div className="absolute inset-0 z-10">{children}</div> : null}
      </section>
    )
  }
  return (
    <LazyMotion features={domAnimation}>
      <section ref={ref} className={cn("relative h-[220svh]", className)}>
        <div className="sticky top-0 h-svh overflow-hidden">
          <m.img src={from} {...photoMark(slot)} onError={a.failed} alt={alt} className="absolute inset-0 h-full w-full object-cover will-change-transform" style={{ scale: zoom }} loading="lazy" decoding="async" />
          <m.img src={to} {...photoMark(toSlot)} onError={b.failed} alt={toAlt ?? ""} className="absolute inset-0 h-full w-full object-cover will-change-[clip-path]" style={{ clipPath: clip }} loading="lazy" decoding="async" />
          {children ? <div className="absolute inset-0 z-10">{children}</div> : null}
        </div>
      </section>
    </LazyMotion>
  )
}
