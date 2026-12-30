import { StreetMap } from "./StreetMap"
import { site } from "../site.config"
import { scheduleLines } from "../features/booking-logic"
import { FactsBlock } from "@/components/facts-block"
import facts from "../facts"

export function Visit() {
  const b = site.business
  return (
    <section id="visit" aria-labelledby="visit-title" className="section-space bg-[var(--butter)]">
      <div className="mx-auto grid max-w-[1360px] gap-12 px-5 md:grid-cols-12 md:px-10">
        <div className="md:col-span-5">
          <h2 id="visit-title" className="plume-display text-[clamp(3.5rem,8vw,7.5rem)]">Come by</h2>
          <address className="mt-6 text-xl not-italic leading-relaxed">
            {b.address}
            <br />
            {b.transit}
          </address>
          <p className="mt-4 text-lg">
            <a className="fx-underline plume-focus font-semibold" href={`tel:${b.phone.replace(/\D/g, "")}`}>{b.phone}</a>
            <br />
            <a className="fx-underline plume-focus" href={`mailto:${b.email}`}>{b.email}</a>
          </p>
          <table className="mt-8 w-full max-w-md text-[17px]">
            <caption className="mb-2 text-left font-semibold">Opening hours</caption>
            <tbody>
              {scheduleLines(site).map((l) => (
                <tr key={l.days} className="border-b border-[var(--plum)]/25">
                  <th scope="row" className="py-2 text-left font-normal">{l.days}</th>
                  <td className="py-2 text-right tabular-nums">{l.hours}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-[15px]">We speak {b.languages.slice(0, -1).join(", ")} and {b.languages[b.languages.length - 1]}.</p>
        </div>
        <div className="md:col-span-7">
          <StreetMap />
        </div>
        <dl className="grid gap-8 border-t-2 border-[var(--plum)] pt-10 sm:grid-cols-2 md:col-span-12 lg:grid-cols-4">
          {site.policies.map((p) => (
            <div key={p.title}>
              <dt className="plume-roman text-2xl">{p.title}</dt>
              <dd className="mt-2 leading-relaxed">{p.body}</dd>
            </div>
          ))}
        </dl>
        <FactsBlock
          facts={facts}
          headingLevel={3}
          className="plume-facts max-w-3xl md:col-span-12 [&>h3]:text-2xl [&>div]:mt-3 [&>div]:text-[17px] [&>div]:opacity-100"
        />
      </div>
    </section>
  )
}
