import { Stagger, StaggerItem } from "@/components/fx"
import { site } from "../site.config"
import { StylistSticker } from "../components/StylistSticker"
import { goTo, type Visit } from "./visit"

export function Stylists({ visit }: { visit: Visit }) {
  return (
    <section id="stylists" aria-labelledby="stylists-title" className="section-space">
      <div className="mx-auto max-w-[1360px] px-5 md:px-10">
        <div className="grid gap-6 md:grid-cols-12 md:items-end">
          <h2 id="stylists-title" className="plume-display text-[clamp(3.5rem,8vw,7.5rem)] md:col-span-7">The chairs</h2>
          <p className="max-w-md text-lg leading-relaxed md:col-span-5 md:justify-self-end">
            Four people, two teams. Pick one by name or let the calendar find whoever is free.
          </p>
        </div>
        <Stagger className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {site.team.map((p, i) => (
            <StaggerItem key={p.id} className="h-full">
              <article className={`fx-lift flex h-full flex-col rounded-[1.75rem] border-2 border-[var(--plum)] bg-[var(--paper)] p-6 ${i % 2 ? "lg:mt-10" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <StylistSticker person={p} index={i} size={88} />
                  <span className="rounded-full border-2 border-[var(--plum)] px-3 py-1 text-sm font-medium">{p.team === "hair" ? "Hair" : "Nails"}</span>
                </div>
                <h3 className="plume-display mt-5 text-4xl">{p.name}</h3>
                <p className="mt-1 font-semibold">{p.role}</p>
                <p className="mt-3 text-[15px] leading-relaxed opacity-85">{p.bio}</p>
                <ul className="mt-4 flex flex-wrap gap-1.5" aria-label={`${p.name} is known for`}>
                  {p.known.map((k) => (
                    <li key={k} className="rounded-full bg-[var(--blush)] px-3 py-1 text-sm">
                      {k}
                    </li>
                  ))}
                </ul>
                {site.features.booking && (
                  <div className="mt-auto pt-6">
                  <button
                    type="button"
                    onClick={() => {
                      visit.choose(p.team, p.id)
                      visit.setStep(visit.ids.length ? 3 : 1)
                      goTo("booking")
                    }}
                    className="plume-focus inline-flex h-12 w-full items-center justify-center rounded-full bg-[var(--plum)] px-5 font-semibold text-[var(--butter)] transition-transform hover:-translate-y-0.5"
                  >
                    Book with {p.name.split(" ")[0]}
                  </button>
                  </div>
                )}
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  )
}
