// Headline type, second wave: letters that flip in on a hinge, a typewriter with a caret, and a marker that sweeps
// behind the words that matter. The words are always real text for screen readers and search engines (the moving
// pieces are hidden from them); boxes are reserved so nothing shifts; under reduced motion each is plain, still text.
import { useEffect, useRef, useState, type ReactNode } from "react"
import { LazyMotion, domAnimation, m, useInView } from "motion/react"
import { cn } from "@/lib/utils"
import { useAutoMotion, useFinePointer, useMotionTokens } from "./motion"
import { useOnScreen } from "./live"

type Tag = "h1" | "h2" | "h3" | "p" | "span" | "div"

/**
 * Letters roll into place on a 3D hinge, one after another, when the line enters (or on load); on desktop, hovering the
 * line rolls them over once more. A bold section title, a launch word. Reduced motion: the text, still. Phones: the
 * entrance only.
 */
export function FlipLetters({ text, as = "h2", trigger = "inView", className }: { text: string; as?: Tag; trigger?: "inView" | "load"; className?: string }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLElement>(null)
  const seen = useInView(ref, { once: true, margin: "0px 0px -10% 0px" })
  const [turns, setTurns] = useState(0)
  const go = trigger === "load" || seen
  const El = as as "span"
  if (t.reduced) return <El className={className}>{text}</El>
  const words = text.split(/\s+/).filter(Boolean)
  let at = 0
  return (
    <LazyMotion features={domAnimation}>
      <El
        ref={ref as never}
        aria-label={text}
        className={cn("[perspective:900px]", className)}
        onPointerEnter={fine ? () => go && setTurns((n) => n + 1) : undefined}
      >
        {words.map((word, w) => (
          <span key={w} aria-hidden="true" className="inline-block whitespace-nowrap">
            {Array.from(word).map((ch, i) => {
              const k = at++
              return (
                <m.span
                  key={i}
                  className="inline-block will-change-transform [backface-visibility:hidden]"
                  style={{ transformOrigin: "50% 50% -0.45em" }}
                  initial={{ rotateX: -100, opacity: 0 }}
                  animate={go ? { rotateX: turns * 360, opacity: 1 } : { rotateX: -100, opacity: 0 }}
                  transition={{ duration: t.slow, ease: t.ease, delay: (turns ? 0 : 0.05) + k * t.stagger * 0.45 }}
                >
                  {ch}
                </m.span>
              )
            })}
            {w < words.length - 1 ? " " : null}
          </span>
        ))}
      </El>
    </LazyMotion>
  )
}

/**
 * A headline that types its last words, holds, erases and types the next, with a blinking caret. `prefix`: the fixed
 * start ("We build"); `phrases`: 2-5 endings. The box is sized for the longest ending, so nothing below it moves.
 * Screen readers get the prefix and every ending once. It starts on the first ending, whole. Reduced motion: the first
 * ending, still, no caret. Phones: the same.
 */
export function Typewriter({ prefix, phrases, as = "h1", className, speed = 1 }: { prefix?: ReactNode; phrases: string[]; as?: Tag; className?: string; speed?: number }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLElement>(null)
  const on = useOnScreen(ref)
  const [state, setState] = useState({ i: 0, n: phrases[0]?.length ?? 0, del: false })
  useAutoMotion()
  useEffect(() => {
    if (t.paused || !on || phrases.length < 2) return
    const word = phrases[state.i] ?? ""
    const k = 1 / Math.max(0.25, speed)
    let wait = 0
    let next = state
    if (!state.del && state.n >= word.length) {
      wait = 1900 * k
      next = { ...state, del: true }
    } else if (state.del && state.n <= 0) {
      wait = 260 * k
      next = { i: (state.i + 1) % phrases.length, n: 0, del: false }
    } else if (state.del) {
      wait = 34 * k
      next = { ...state, n: state.n - 1 }
    } else {
      wait = (62 + ((state.n * 37) % 5) * 14) * k
      next = { ...state, n: state.n + 1 }
    }
    const id = window.setTimeout(() => setState(next), wait)
    return () => window.clearTimeout(id)
  }, [state, on, t.paused, phrases, speed])
  const El = as as "span"
  const shown = (phrases[state.i] ?? "").slice(0, t.paused ? undefined : state.n)
  return (
    <El ref={ref as never} className={className}>
      {prefix ? <>{prefix} </> : null}
      <span className="sr-only">{phrases.join(", ")}</span>
      <span aria-hidden="true" className="inline-grid align-bottom">
        {phrases.map((p, i) => (
          <span key={i} className="invisible col-start-1 row-start-1">
            {p}
            <span className="inline-block w-[0.08em]" />
          </span>
        ))}
        <span className="col-start-1 row-start-1 text-primary">
          {shown}
          {t.paused ? null : <span className="fx-caret ml-[0.04em] inline-block h-[0.86em] w-[0.06em] translate-y-[0.1em] rounded-full bg-current align-baseline" />}
        </span>
      </span>
    </El>
  )
}

/** A word or phrase the marker sweeps behind (inside HighlightSweep). */
export function Mark({ children }: { children: ReactNode }) {
  return <span className="fx-mark">{children}</span>
}

/**
 * A marker sweeps behind the words that matter, one mark after another, when the line enters: an editorial headline
 * or a pull quote. Wrap the key words in <Mark>. `variant`: "marker" (a low band) or "block" (the word knocks out of a
 * full band). Works across line breaks. Reduced motion: the marks, already drawn. Phones: the same.
 */
export function HighlightSweep({ children, as = "h2", variant = "marker", className }: { children: ReactNode; as?: Tag; variant?: "marker" | "block"; className?: string }) {
  const ref = useRef<HTMLElement>(null)
  const seen = useInView(ref, { once: true, margin: "0px 0px -12% 0px" })
  useEffect(() => {
    const marks = ref.current?.querySelectorAll<HTMLElement>(".fx-mark") ?? []
    marks.forEach((el, i) => el.style.setProperty("--fx-i", String(i)))
  }, [])
  const El = as as "span"
  return (
    <El ref={ref as never} data-on={seen || undefined} data-variant={variant} className={cn("fx-sweep", className)}>
      {children}
    </El>
  )
}
