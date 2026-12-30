// Card layouts with one idea each: a pointer light on a bento grid, cards that stack while scrolling, a drifting wall of
// quotes, and a logo cloud. Colours from the theme tokens; each has a still, readable version under reduced motion.
import { Children, useRef, type CSSProperties, type ReactNode } from "react"
import { LazyMotion, domAnimation, m, useScroll, useTransform, type MotionValue } from "motion/react"
import { cn } from "@/lib/utils"
import { useAutoMotion, useFinePointer, useMotionTokens } from "./motion"
import { Marquee } from "./css"

/**
 * A bento grid lit by one pointer light: the BORDERS of the cards near the pointer glow in the primary colour and a faint
 * spotlight follows inside. One listener on the grid writes --x/--y on each card. Touch and reduced motion: a still,
 * subtle border. Put <GlowCard>s inside; the grid layout is yours (className).
 */
export function GlowGrid({ children, className, size = 360 }: { children: ReactNode; className?: string; size?: number }) {
  const t = useMotionTokens()
  const fine = useFinePointer()
  const ref = useRef<HTMLDivElement>(null)
  const live = fine && !t.reduced
  return (
    <div
      ref={ref}
      className={cn("fx-glow-grid", className)}
      data-live={live || undefined}
      style={{ "--fx-glow-size": `${size}px` } as CSSProperties}
      onPointerMove={
        live
          ? (e) => {
              for (const card of ref.current?.querySelectorAll<HTMLElement>("[data-glow-card]") ?? []) {
                const r = card.getBoundingClientRect()
                card.style.setProperty("--x", `${e.clientX - r.left}px`)
                card.style.setProperty("--y", `${e.clientY - r.top}px`)
              }
            }
          : undefined
      }
    >
      {children}
    </div>
  )
}

export function GlowCard({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-glow-card="" className={cn("fx-glow-card rounded-2xl border bg-card p-6", className)}>
      {children}
    </div>
  )
}

/**
 * Cards that stick and stack while scrolling: each one pins a little lower than the last, and the ones underneath scale
 * down slightly and dim. Process steps, case studies, plans. Reduced motion: a plain stack. Phones: the same, smaller
 * offsets. Each child is one card (give it its own background).
 */
export function StackCards({ children, className, top = 96, offset = 24 }: { children: ReactNode; className?: string; top?: number; offset?: number }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })
  const cards = Children.toArray(children)
  if (t.reduced) return <div className={cn("grid gap-6", className)}>{cards}</div>
  return (
    <LazyMotion features={domAnimation}>
      <div ref={ref} className={cn("relative", className)} style={{ "--fx-stack-top": `${top}px`, "--fx-stack-offset": `${offset}px` } as CSSProperties}>
        {cards.map((card, i) => (
          <StackCard key={i} index={i} count={cards.length} progress={scrollYProgress}>
            {card}
          </StackCard>
        ))}
      </div>
    </LazyMotion>
  )
}

function StackCard({ index, count, progress, children }: { index: number; count: number; progress: MotionValue<number>; children: ReactNode }) {
  const depth = count - 1 - index
  const start = index / count
  const scale = useTransform(progress, [start, 1], [1, 1 - depth * 0.04])
  const dim = useTransform(progress, [start, 1], [0, Math.min(0.5, depth * 0.14)])
  return (
    <div className="fx-stack-slot sticky" style={{ "--i": index } as CSSProperties}>
      <m.div className="relative origin-top will-change-transform" style={{ scale }}>
        {children}
        <m.div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] bg-background" style={{ opacity: dim, borderRadius: "inherit" }} />
      </m.div>
    </div>
  )
}

export type Testimonial = { quote: ReactNode; name: string; role?: string; avatar?: string }

/** A designed avatar: the person's initials in the display face on a soft palette gradient (never a pale single letter). */
function Monogram({ name }: { name: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("")
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 360
  return (
    <span
      aria-hidden="true"
      className="grid h-10 w-10 place-items-center rounded-full bg-primary font-display text-sm font-semibold tracking-tight text-primary-foreground ring-2 ring-background"
      // Only --primary: a theme that writes --accent as hex (#000) made the whole gradient invalid, and the
      // initials vanished on a light card (CEO 11.11, an empty circle on every review). Theme tokens only.
      style={{ background: `linear-gradient(135deg, hsl(var(--primary)), hsl(var(--primary) / ${0.62 + (h % 25) / 100}))` }}
    >
      {initials}
    </span>
  )
}

/**
 * A wall of quote cards in 2-3 columns drifting up at different speeds, with soft top and bottom fades; it pauses on
 * hover and keyboard focus. Phones: one column. Reduced motion: a static grid of the quotes.
 */
export function TestimonialWall({ items, className, columns = 3, seconds = 40, label = "What customers say" }: { items: Testimonial[]; className?: string; columns?: 2 | 3; seconds?: number; label?: string }) {
  useAutoMotion()
  const cols = Array.from({ length: columns }, (_, c) => items.filter((_, i) => i % columns === c))
  // Photos only when EVERY person has one: a wall of some faces and some letters looks unfinished.
  const photos = items.length > 0 && items.every((q) => !!q.avatar)
  return (
    <div role="region" aria-label={label} className={cn("fx-wall fx-wall-fade grid gap-5", columns === 3 ? "md:grid-cols-2 lg:grid-cols-3" : "md:grid-cols-2", className)}>
      {cols.map((col, c) => (
        <div key={c} className={cn("fx-wall-col pt-10", c === 1 && "max-md:hidden", c === 2 && "max-lg:hidden")} style={{ "--fx-wall-duration": `${seconds * (1 + c * 0.22)}s` } as CSSProperties}>
          <div className="fx-wall-track" data-reverse={c % 2 === 1 || undefined}>
            {[0, 1].map((copy) => (
              <div key={copy} className="grid gap-5 pb-5" aria-hidden={copy === 1 || undefined}>
                {col.map((q, i) => (
                  <figure key={i} className="rounded-2xl border bg-card p-6 shadow-sm">
                    <blockquote className="text-[15px] leading-relaxed text-foreground">{q.quote}</blockquote>
                    <figcaption className="mt-5 flex items-center gap-3">
                      {photos ? <img src={q.avatar} alt="" width={40} height={40} loading="lazy" decoding="async" className="h-10 w-10 rounded-full object-cover ring-2 ring-background" /> : <Monogram name={q.name} />}
                      <span className="text-sm leading-tight">
                        <span className="block font-medium text-foreground">{q.name}</span>
                        {q.role ? <span className="block text-muted-foreground">{q.role}</span> : null}
                      </span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * Two rows of client logos running in opposite directions with soft edges; logos rest grey and dim and take their own
 * colour on hover (desktop). Pass logos as <img> or SVG nodes. Reduced motion: two still, wrapped rows.
 */
export function LogoCloud({ logos, className, label = "Our clients", seconds = 45 }: { logos: ReactNode[]; className?: string; label?: string; seconds?: number }) {
  const half = Math.ceil(logos.length / 2)
  const rows = logos.length > 6 ? [logos.slice(0, half), logos.slice(half)] : [logos, [...logos].reverse()]
  return (
    <div className={cn("fx-logo-cloud grid gap-8", className)}>
      {rows.map((row, r) => (
        <Marquee key={r} label={r === 0 ? label : `${label} (more)`} seconds={seconds + r * 6} reverse={r === 1} gap={64}>
          {row.map((logo, i) => (
            <span key={i} className="fx-logo flex h-10 items-center">
              {logo}
            </span>
          ))}
        </Marquee>
      ))}
    </div>
  )
}
