import { site } from "../site.config"
import { BookingPanel } from "./BookingPanel"
import type { Visit } from "./visit"

export function Booking({ visit, today }: { visit: Visit; today?: Date }) {
  return (
    <section id="booking" aria-labelledby="booking-title" className="relative bg-[var(--plum)] text-[var(--paper)]">
      <div className="mx-auto max-w-[1360px] px-5 py-16 md:px-10 md:py-24">
        <div className="mb-10 grid gap-6 md:grid-cols-12 md:items-end">
          <h2 id="booking-title" className="plume-display text-[clamp(3.5rem,8vw,7.5rem)] text-[var(--butter)] md:col-span-7">
            Book a chair
          </h2>
          <p className="max-w-md text-lg leading-relaxed md:col-span-5 md:justify-self-end">
            Four steps, about a minute. Nothing to pay now; we hold your time and you pay at {site.business.shortName}.
          </p>
        </div>
        <BookingPanel visit={visit} today={today} />
      </div>
    </section>
  )
}
