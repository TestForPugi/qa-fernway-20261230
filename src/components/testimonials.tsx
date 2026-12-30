// Customer words as an owner-fillable slot. A site config carries `testimonials: []`; the block does not exist on
// the published page (no heading, no section, no nav link) until the owner adds real words. Nothing here ever
// writes a quote or a name of its own.
//
//   const items = visibleTestimonials(site.testimonials)   // custom section: `if (!items.length) return null`
//   <Testimonials items={site.testimonials} title="What guests say" />   // ready-made section
//   navLinks(links, items.length > 0, "reviews")            // drop the nav entry while the block is hidden
import type { ReactNode } from "react"

export interface Testimonial {
  quote: string
  /** "Maria" or "Maria K." */
  name: string
  /** "Leeds", "Friday night": town or occasion, shown after the name. */
  place?: string
}

/** Prompts for the owner, shown in the editor and written in the config comment. Never rendered on the page. */
export const TESTIMONIAL_PROMPTS = {
  quote: "[Your customer's words]",
  name: "[First name, town]",
  hint: "Add 2–3 real reviews",
} as const

const isPrompt = (s: string) => /^\s*\[.*\]\s*$/.test(s)

/** The entries that are real: both a quote and a name, and neither one is a left-over prompt. */
export function visibleTestimonials<T extends { quote: string; name: string }>(list: readonly T[] | null | undefined): T[] {
  return (list ?? []).filter((t) => {
    const quote = (t.quote ?? "").trim()
    const name = (t.name ?? "").trim()
    return quote !== "" && name !== "" && !isPrompt(quote) && !isPrompt(name)
  })
}

/** Keep a nav/anchor entry only when the block it points to is on the page. */
export function navLinks<L extends { id?: string; href?: string }>(links: readonly L[], hasTestimonials: boolean, sectionId = "reviews"): L[] {
  if (hasTestimonials) return [...links]
  return links.filter((l) => l.id !== sectionId && l.href !== `#${sectionId}`)
}

export interface TestimonialsProps {
  items: readonly Testimonial[] | null | undefined
  title: string
  id?: string
  className?: string
  /** Own markup per entry; the default is a figure with the quote and a caption. */
  renderItem?: (t: Testimonial, index: number) => ReactNode
}

/** Renders nothing at all while no real testimonial is set. */
export function Testimonials({ items, title, id = "reviews", className, renderItem }: TestimonialsProps) {
  const shown = visibleTestimonials(items)
  if (!shown.length) return null
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={className} data-testimonials="">
      <h2 id={`${id}-title`}>{title}</h2>
      <ul className="grid list-none gap-6 p-0 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((t, i) => (
          <li key={`${t.name}-${i}`}>
            {renderItem ? (
              renderItem(t, i)
            ) : (
              <figure>
                <blockquote>“{t.quote}”</blockquote>
                <figcaption>
                  {t.name}
                  {t.place ? `, ${t.place}` : ""}
                </figcaption>
              </figure>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
