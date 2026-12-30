import { Reveal } from "@/components/fx"
import { visibleTestimonials } from "@/components/testimonials"
import { site } from "../site.config"

/** The quiet moment: the house note set large; real client notes follow it only once the owner adds them. */
export function Voices() {
  const notes = visibleTestimonials(site.testimonials)
  return (
    <section aria-labelledby="voices-title" className="section-space">
      <div className="mx-auto max-w-[1360px] px-5 md:px-10">
        <h2 id="voices-title" className="sr-only">{notes.length ? "How we work, and what clients say" : "How we work"}</h2>
        <Reveal>
          <p className="plume-display max-w-[19ch] text-[clamp(2.4rem,5.4vw,5.25rem)] leading-[1.02]">{site.houseNote}</p>
        </Reveal>
        {notes.length ? (
          <ul className="mt-16 grid gap-10 border-t-2 border-[var(--plum)] pt-10 md:grid-cols-3">
            {notes.map((t) => (
              <li key={t.name}>
                <blockquote className="text-lg leading-relaxed">“{t.quote}”</blockquote>
                <p className="mt-4 font-semibold">
                  {t.name}<span className="font-normal opacity-75">, {t.service}</span>
                </p>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  )
}
