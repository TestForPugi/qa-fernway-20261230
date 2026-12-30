// Hero type: the headline assembles word by word on load. The words are real text from the first
// frame (screen readers and search engines read them; the largest paint is the text itself).
import { useEffect, useState } from "react"
import { LazyMotion, domAnimation, m, AnimatePresence } from "motion/react"
import { cn } from "@/lib/utils"
import { useAutoMotion, useMotionTokens } from "./motion"

/**
 * Signature-grade headline: words rise out of a mask one after another and come into focus (a soft
 * blur on lively and bold sites). Bold personality adds a slight rotation. Reduced motion: the headline is simply there. `as="span"` with a `delay` runs one
 * line of a multi-line title after another (the designed page's HeroTitle).
 */
export function KineticHeadline({ text, className, as = "h1", delay = 0 }: { text: string; className?: string; as?: "h1" | "h2" | "p" | "span"; delay?: number }) {
  const t = useMotionTokens()
  const Tag = as
  const words = text.split(/\s+/).filter(Boolean)
  const soft = t.personality !== "calm"
  if (t.reduced) return <Tag className={className}>{text}</Tag>
  return (
    <LazyMotion features={domAnimation}>
      <Tag className={className} aria-label={text}>
        {words.map((word, i) => (
          <span key={`${word}-${i}`} aria-hidden="true" className="inline-block overflow-hidden pb-[0.12em] align-bottom">
            <m.span
              className="inline-block"
              initial={{ y: "105%", rotate: t.personality === "bold" ? 4 : 0, opacity: 0.001, filter: soft ? "blur(6px)" : "blur(0px)" }}
              animate={{ y: "0%", rotate: 0, opacity: 1, filter: "blur(0px)" }}
              transition={{ duration: t.slow, ease: t.ease, delay: 0.05 + delay + i * t.stagger }}
            >
              {word}
            </m.span>
            {i < words.length - 1 ? " " : null}
          </span>
        ))}
      </Tag>
    </LazyMotion>
  )
}

/** One word in a line swaps every few seconds ("Coffee for mornings / deadlines / friends"), blurring out and into focus. Stops on reduced motion and when the intro settles. */
export function RotatingWords({ words, className, interval = 2600 }: { words: readonly string[]; className?: string; interval?: number }) {
  const t = useMotionTokens()
  const [i, setI] = useState(0)
  useAutoMotion(words.length > 1)
  useEffect(() => {
    if (t.paused || words.length < 2) return
    const id = window.setInterval(() => setI((n) => (n + 1) % words.length), interval)
    return () => window.clearInterval(id)
  }, [t.paused, words.length, interval])
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a), "")
  return (
    <LazyMotion features={domAnimation}>
      <span className={cn("relative inline-grid align-bottom", className)} aria-live="polite">
        {/* The longest word holds the width: no layout shift when the word changes. */}
        <span className="invisible col-start-1 row-start-1" aria-hidden="true">{longest}</span>
        <AnimatePresence mode="wait" initial={false}>
          <m.span
            key={words[i]}
            className="col-start-1 row-start-1"
            initial={{ y: "40%", opacity: 0, filter: "blur(8px)" }}
            animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
            exit={{ y: "-40%", opacity: 0, filter: "blur(8px)" }}
            transition={{ duration: t.base, ease: t.ease }}
          >
            {words[i]}
          </m.span>
        </AnimatePresence>
      </span>
    </LazyMotion>
  )
}
