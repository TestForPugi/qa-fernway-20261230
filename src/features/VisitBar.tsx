import { useEffect, useState } from "react"
import { site } from "../site.config"
import { formatDuration, money, totals } from "./booking-logic"
import { goTo, type Visit } from "./visit"

/** A floating running total while services are picked and the booking panel is off screen. */
export function VisitBar({ visit }: { visit: Visit }) {
  const t = totals(site, visit.ids)
  const [bookingInView, setBookingInView] = useState(false)
  useEffect(() => {
    const el = document.getElementById("booking")
    if (!el) return
    const io = new IntersectionObserver(([e]) => setBookingInView(e.isIntersecting), { threshold: 0.05 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  if (!t.services.length || bookingInView || visit.booking) return null
  return (
    <div className="visit-bar fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl md:bottom-6">
      <div className="sticker flex items-center justify-between gap-3 rounded-full bg-[var(--butter)] py-2 pl-5 pr-2">
        <p className="text-[15px] font-medium">
          <span className="font-semibold">{money(t.price)}</span>, {formatDuration(t.minutes)}
        </p>
        <button
          type="button"
          onClick={() => {
            visit.setStep(2)
            goTo("booking")
          }}
          className="plume-focus inline-flex h-11 items-center rounded-full bg-[var(--plum)] px-5 font-semibold text-[var(--butter)]"
        >
          Choose a stylist
        </button>
      </div>
    </div>
  )
}
