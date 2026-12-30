import { Check, Plus } from "@phosphor-icons/react"
import { Reveal } from "@/components/fx"
import { site } from "../site.config"
import { formatDuration, money, totals } from "./booking-logic"
import { goTo, type Visit } from "./visit"

export function ServicesMenu({ visit }: { visit: Visit }) {
  const t = totals(site, visit.ids)
  return (
    <section id="services" aria-labelledby="services-title" className="section-space bg-[var(--paper)]">
      <div className="mx-auto max-w-[1360px] px-5 md:px-10">
        <Reveal className="grid gap-6 md:grid-cols-12 md:items-end">
          <h2 id="services-title" className="plume-display text-[clamp(3.5rem,8vw,7.5rem)] md:col-span-7">The menu</h2>
          <p className="max-w-md text-lg leading-relaxed md:col-span-5 md:justify-self-end">
            Tap what you want done. The total adds up as you go, and the time tells you how long to park.
          </p>
        </Reveal>

        <div className="mt-12 grid gap-x-8 gap-y-12 lg:grid-cols-3">
          {site.serviceGroups.map((group) => (
            <div key={group.id} role="group" aria-labelledby={`group-${group.id}`}>
              <div className="flex items-baseline justify-between border-b-2 border-[var(--plum)] pb-3">
                <h3 id={`group-${group.id}`} className="plume-roman text-3xl">{group.label}</h3>
                <span className="text-sm font-medium">{site.services.filter((s) => s.group === group.id).length} services</span>
              </div>
              <p className="mt-3 text-[15px] leading-relaxed opacity-80">{group.blurb}</p>
              <ul className="mt-4">
                {site.services
                  .filter((s) => s.group === group.id)
                  .map((s) => {
                    const on = visit.ids.includes(s.id)
                    return (
                      <li key={s.id}>
                        <button
                          type="button"
                          aria-pressed={on}
                          onClick={() => visit.toggle(s.id)}
                          className={`plume-focus group flex w-full items-start gap-4 border-b border-[var(--blush-deep)] py-4 text-left transition-colors ${on ? "bg-[var(--butter)]/70" : "hover:bg-[var(--blush)]/60"}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-[var(--plum)] transition-colors ${on ? "bg-[var(--plum)] text-[var(--butter)]" : "bg-transparent"}`}
                          >
                            {on ? <Check size={16} weight="bold" /> : <Plus size={16} weight="bold" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="text-[17px] font-semibold">{s.name}</span>
                              {s.tag && <span className="rounded-full bg-[var(--berry)] px-2 py-0.5 text-xs font-semibold text-[var(--paper)]">{s.tag}</span>}
                            </span>
                            <span className="mt-0.5 block text-[15px] opacity-75">{s.note}</span>
                          </span>
                          <span className="shrink-0 text-right">
                            <span className="block text-[17px] font-semibold tabular-nums">{money(s.price)}</span>
                            <span className="block text-sm tabular-nums opacity-70">{formatDuration(s.minutes)}</span>
                          </span>
                        </button>
                      </li>
                    )
                  })}
              </ul>
            </div>
          ))}
        </div>

        <div
          className="sticker mt-12 flex flex-col gap-4 rounded-[2rem] bg-[var(--blush)] p-5 md:flex-row md:items-center md:justify-between md:p-6"
          aria-live="polite"
        >
          {t.services.length === 0 ? (
            <p className="text-lg">Nothing picked yet. Most first visits are a cut plus a gel manicure, about 1 h 45 min.</p>
          ) : (
            <p className="text-lg">
              <span className="font-semibold">{t.services.length} {t.services.length === 1 ? "service" : "services"}</span>, {formatDuration(t.minutes)}, total{" "}
              <span data-testid="menu-total" className="plume-roman text-2xl">{money(t.price)}</span>
            </p>
          )}
          {site.features.booking && (
            <button
              type="button"
              disabled={t.services.length === 0}
              onClick={() => {
                visit.setStep(2)
                goTo("booking")
              }}
              className="plume-focus inline-flex h-12 items-center justify-center rounded-full bg-[var(--plum)] px-6 font-semibold text-[var(--butter)] transition-opacity disabled:opacity-40"
            >
              Choose a stylist
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
