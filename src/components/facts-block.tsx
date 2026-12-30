// «At a glance»: the business in plain, quotable sentences (who, what, where, hours, prices, how to book), built
// from the same facts as the JSON-LD and llms.txt. Answer engines quote sentences like these as they are. Place it
// in the contact or about section; style it with the template's own classes via `className`.
import { factSentences, type SiteFacts } from "@/lib/facts"

export function FactsBlock({ facts, title = "At a glance", className = "", headingLevel = 2 }: { facts: SiteFacts; title?: string; className?: string; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? "h2" : "h3"
  const lines = factSentences(facts, facts.lang)
  return (
    <section aria-label={title} className={className} data-facts="">
      <H className="text-base font-semibold">{title}</H>
      <div className="mt-2 space-y-1.5 text-sm leading-relaxed opacity-90">
        {lines.map((l) => (
          <p key={l}>{l}</p>
        ))}
      </div>
    </section>
  )
}
