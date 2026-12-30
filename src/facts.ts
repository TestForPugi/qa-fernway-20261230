// The facts search engines, AI assistants and the «Ask us» widget read: built from site.config.ts, never typed
// twice. vite-facts.ts turns this into JSON-LD, llms.txt, llms-full.txt and the robots.txt AI policy.
import type { AskFlow, FactHours, FactService, SiteFacts, Weekday } from "@/lib/facts"
import { site } from "./site.config"
import { formatDuration, money } from "./features/booking-logic"

const b = site.business
const f = site.features
const bookHref = f.booking ? "#booking" : `tel:${b.phone.replace(/\D/g, "")}`
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`

/** site.business.schedule (0 = Sunday, hours as numbers) -> schema.org order, same hours grouped. */
const hours: FactHours[] = []
for (const d of [1, 2, 3, 4, 5, 6, 0] as const) {
  const v = b.schedule[d]
  if (!v) continue
  const day = (d === 0 ? 7 : d) as Weekday
  const same = hours.find((h) => h.opens === hh(v[0]) && h.closes === hh(v[1]))
  if (same) same.days.push(day)
  else hours.push({ days: [day], opens: hh(v[0]), closes: hh(v[1]) })
}

const services: FactService[] = site.services.map((s) => ({
  name: s.name,
  category: site.serviceGroups.find((g) => g.id === s.group)?.label,
  description: `${s.note}. About ${formatDuration(s.minutes)}.`,
  price: s.price,
}))

const wantFlow: AskFlow = {
  id: "want",
  label: "What would you like?",
  question: "What are you thinking of? Here is what it takes and what it costs; pick the exact service when you book.",
  options: site.serviceGroups.map((g) => {
    const list = site.services.filter((s) => s.group === g.id)
    const who = site.team.filter((t) => t.groups.includes(g.id)).map((t) => `${t.name} (${t.role.toLowerCase()})`)
    return {
      label: g.label,
      answer: `${list.map((s) => `${s.name}, ${formatDuration(s.minutes)}, ${money(s.price)}`).join("; ")}. ${who.length ? `With ${who.join(" or ")}.` : ""}`.trim(),
      action: { label: f.booking ? "Pick a time" : "Call the salon", href: bookHref },
    }
  }),
}

const cheapest = (group: string) => Math.min(...site.services.filter((s) => s.group === group).map((s) => s.price))
const faq = [
  {
    q: `How much is a haircut at ${b.name}?`,
    a: `Cuts at ${b.name} start at ${money(cheapest("cut"))}, colour at ${money(cheapest("colour"))} and nails at ${money(cheapest("nails"))}. Every price is on the menu.`,
  },
  { q: `Does ${b.name} take walk-ins?`, a: `${b.name} takes nail walk-ins every day it is open; hair appointments are booked online or by phone.` },
  ...site.policies.map((p) => ({ q: p.q, a: p.body })),
]

const all = site.services.map((s) => s.price)
const facts: SiteFacts = {
  name: b.name,
  type: "BeautySalon",
  description: `${b.name} is a hair and nail salon on ${b.street} in ${b.neighbourhood}, Brooklyn: cuts, colour, gel and hand-painted nail art, with every price listed and online booking.`,
  lang: "en",
  languages: [],
  phone: b.phone,
  email: b.email,
  place: { street: b.street, locality: "Brooklyn", region: b.state, postalCode: b.zip, country: "US", geo: { lat: b.lat, lng: b.lng } },
  areaServed: [b.neighbourhood, "Brooklyn"],
  hours,
  currency: b.currency,
  priceRange: `${money(Math.min(...all))}–${money(Math.max(...all))}`,
  services,
  faq,
  sections: [
    ...(f.services ? [{ id: "services", title: "The menu", summary: "Every cut, colour and nail service with its time and price." }] : []),
    ...(f.booking ? [{ id: "booking", title: "Book", summary: "Pick services, a stylist and a time." }] : []),
    ...(f.stylists ? [{ id: "stylists", title: "The chairs", summary: "Stylists and nail artists, and what each is known for." }] : []),
    ...(f.gallery ? [{ id: "gallery", title: "Gallery", summary: "Recent hair and nail work." }] : []),
    { id: "visit", title: "Visit", summary: "Address, transit, opening hours and house rules." },
  ],
  booking: f.booking ? { label: "Book online", href: "#booking" } : undefined,
  about: {
    summary: `${b.name}: ${b.tagline}. ${site.houseNote}`,
    people: site.team.map((t) => ({ name: t.name, role: t.role, bio: t.bio })),
  },
  sameAs: [],
  ai: { search: true, train: true },
  assistant: { enabled: f.assistant, flows: [wantFlow] },
}

export default facts
