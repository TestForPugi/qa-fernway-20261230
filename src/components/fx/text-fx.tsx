// Type effects. The words are always real text for screen readers and search engines (the moving pieces are hidden from
// them), nothing shifts the layout, and under reduced motion every one of them is plain, readable text.
import { useEffect, useRef, useState, type ReactNode } from "react"
import { LazyMotion, domAnimation, m, useInView, useScroll, useTransform, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"
import { ScenePauseButton, useAutoMotion, useFilm, useFinePointer, useMotionTokens } from "./motion"
import { FxMissing, FxPhotoProbe, useFxPhoto } from "./photo"

type TextTag = "h1" | "h2" | "h3" | "p" | "span" | "div"

const IN_VIEW = { once: true, margin: "0px 0px -10% 0px" } as const

/**
 * Text splits into words or characters that rise out of a mask one after another when it enters (or on load). Words never
 * break in the middle. Use on a section title, not on long copy. Reduced motion: the text, still. Phones: the same.
 */
export function SplitReveal({
  text,
  as = "h2",
  by = "words",
  trigger = "inView",
  delay = 0,
  className,
}: {
  text: string
  as?: TextTag
  by?: "words" | "chars"
  trigger?: "inView" | "load"
  delay?: number
  className?: string
}) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const seen = useInView(ref, IN_VIEW)
  const go = trigger === "load" || seen
  const Tag = as as "span"
  if (t.reduced) return <Tag className={className}>{text}</Tag>
  const words = text.split(/\s+/).filter(Boolean)
  const step = by === "chars" ? t.stagger * 0.35 : t.stagger
  let unit = 0
  return (
    <LazyMotion features={domAnimation}>
      <Tag ref={ref as never} className={className} aria-label={text}>
        {words.map((word, w) => (
          <span key={w} aria-hidden="true" className="inline-block overflow-hidden whitespace-nowrap pb-[0.1em] align-bottom">
            {(by === "chars" ? Array.from(word) : [word]).map((piece, i) => {
              const at = unit++
              return (
                <m.span
                  key={i}
                  className="inline-block will-change-transform"
                  initial={{ y: "110%", opacity: 0 }}
                  animate={go ? { y: "0%", opacity: 1 } : { y: "110%", opacity: 0 }}
                  transition={{ duration: t.slow, ease: t.ease, delay: delay + at * step }}
                >
                  {piece}
                </m.span>
              )
            })}
            {w < words.length - 1 ? " " : null}
          </span>
        ))}
      </Tag>
    </LazyMotion>
  )
}

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=?/<>"

/**
 * Glyphs decode into the text from left to right when it enters, and again on hover when `hover` is set (desktop). The
 * final text holds the width from the first frame, so nothing shifts. Short labels, numbers, a tech eyebrow. Reduced
 * motion: the text, still.
 */
export function TextScramble({ text, className, hover = false, duration }: { text: string; className?: string; hover?: boolean; duration?: number }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLSpanElement>(null)
  const seen = useInView(ref, { once: true, margin: "0px 0px -10% 0px" })
  const [shown, setShown] = useState(text)
  const [run, setRun] = useState(0)
  useEffect(() => {
    if (t.reduced || !seen) return setShown(text)
    const total = (duration ?? t.slow * 1.4) * 1000
    const chars = Array.from(text)
    // Each character settles at its own moment, left to right with a little jitter.
    const settle = chars.map((_, i) => (i / Math.max(1, chars.length)) * total * 0.75 + Math.random() * total * 0.25)
    const start = performance.now()
    let raf = 0
    let lastSwap = 0
    const tick = (now: number) => {
      const el = now - start
      if (now - lastSwap > 45) {
        lastSwap = now
        setShown(chars.map((c, i) => (c === " " || el >= settle[i]! ? c : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]!)).join(""))
      }
      if (el < total) raf = requestAnimationFrame(tick)
      else setShown(text)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [text, seen, run, t.reduced, t.slow, duration])
  return (
    <span
      ref={ref}
      className={cn("relative inline-block", className)}
      onPointerEnter={hover && fine && !t.reduced ? () => setRun((n) => n + 1) : undefined}
    >
      <span className="sr-only">{text}</span>
      {/* The final text holds the box; the scrambling copy sits over it. */}
      <span aria-hidden="true" className="invisible">{text}</span>
      <span aria-hidden="true" className="absolute inset-0 overflow-hidden">{shown}</span>
    </span>
  )
}

/**
 * Words come into focus one after another (blur, fade and a tiny rise) when the line enters. Calm and editorial; good for
 * a lead paragraph or a quote. Reduced motion: the text, still.
 */
export function BlurReveal({ text, as = "p", className, delay = 0 }: { text: string; as?: TextTag; className?: string; delay?: number }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const seen = useInView(ref, IN_VIEW)
  const Tag = as as "span"
  if (t.reduced) return <Tag className={className}>{text}</Tag>
  const words = text.split(/\s+/).filter(Boolean)
  return (
    <LazyMotion features={domAnimation}>
      <Tag ref={ref as never} className={className} aria-label={text}>
        {words.map((word, i) => (
          <m.span
            key={i}
            aria-hidden="true"
            className="inline-block will-change-[filter,transform]"
            initial={{ opacity: 0, filter: "blur(10px)", y: "0.25em" }}
            animate={seen ? { opacity: 1, filter: "blur(0px)", y: "0em" } : { opacity: 0, filter: "blur(10px)", y: "0.25em" }}
            transition={{ duration: t.slow, ease: t.ease, delay: delay + i * t.stagger * 0.8 }}
          >
            {word}
            {i < words.length - 1 ? " " : null}
          </m.span>
        ))}
      </Tag>
    </LazyMotion>
  )
}

/** A light sweeps slowly across short text (an eyebrow, a badge, a price note). Pure CSS. Reduced motion: still text. */
export function ShimmerText({ children, className }: { children: ReactNode; className?: string }) {
  useAutoMotion()
  return <span className={cn("fx-shimmer-text", className)}>{children}</span>
}

/**
 * A paragraph's words light up from faint to full as it scrolls through the screen: the reader's eye is led line by line.
 * One statement paragraph per page. Reduced motion: the paragraph at full strength. Phones: the same.
 */
export function ScrollTextFill({ text, as = "p", className }: { text: string; as?: TextTag; className?: string }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] })
  const Tag = as as "span"
  if (t.reduced) return <Tag className={className}>{text}</Tag>
  const words = text.split(/\s+/).filter(Boolean)
  return (
    <LazyMotion features={domAnimation}>
      <Tag ref={ref as never} className={className} aria-label={text}>
        {words.map((word, i) => (
          <FillWord key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>
            {word}
            {i < words.length - 1 ? " " : null}
          </FillWord>
        ))}
      </Tag>
    </LazyMotion>
  )
}

function FillWord({ progress, range, children }: { progress: MotionValue<number>; range: [number, number]; children: ReactNode }) {
  const opacity = useTransform(progress, range, [0.18, 1])
  return (
    <m.span aria-hidden="true" style={{ opacity }}>
      {children}
    </m.span>
  )
}

/**
 * Huge display text cut out of a photo (`src`) or a playing video (`video`). The text stays real text. Video: the light
 * theme screens a black-on-page layer over the film, the dark theme multiplies white-on-page, so the film shows only
 * through the letters. Reduced motion: the video does not play (its poster or first frame). Phones: the same; keep the
 * word short so it stays huge. `slot`: the Pugi slot of the photo; with no photo (or a file that fails) the text is cut
 * out of the brand gradient and the hidden marker stands for the photo.
 */
export function MaskedText({
  text,
  src,
  slot,
  video,
  poster,
  as = "h2",
  className,
}: {
  text: string
  src?: string
  slot?: string
  video?: string
  poster?: string
  as?: TextTag
  className?: string
}) {
  const Tag = as as "span"
  const photo = useFxPhoto(src)
  // A film keeps playing and carries its own pause button (no page-wide one).
  const film = useFilm(video)
  if (video)
    return (
      <div className={cn("relative isolate overflow-hidden", className)}>
        <video ref={film.ref} data-fx-own="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" src={video} poster={poster} muted loop playsInline autoPlay={!film.pause.still} preload="metadata" />
        <Tag className="relative block bg-background text-center text-foreground mix-blend-screen dark:mix-blend-multiply">{text}</Tag>
        <ScenePauseButton pause={film.pause} />
      </div>
    )
  return (
    <>
      <Tag
        className={cn("block bg-cover bg-center bg-clip-text text-transparent [-webkit-background-clip:text]", className)}
        style={{ backgroundImage: photo.shown ? `url("${src}")` : "linear-gradient(120deg, hsl(var(--primary)), hsl(var(--accent)))" }}
      >
        {text}
      </Tag>
      {photo.shown ? <FxPhotoProbe slot={slot} src={src} onError={photo.failed} /> : <FxMissing slot={slot} src={src} />}
    </>
  )
}
