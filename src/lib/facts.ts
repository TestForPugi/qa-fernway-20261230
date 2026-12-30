// The business facts every search engine, AI assistant and the «Ask us» widget read. One object, built in
// `src/facts.ts` from `src/site.config.ts`, so the name, address, phone, hours and prices are written once and
// are the same in the page, the JSON-LD, llms.txt and the assistant's answers (entity consistency).
//
// Pure data and pure helpers: no DOM, no fetch. `vite-facts.ts` imports this at build time.

/** 1 = Monday ... 7 = Sunday (schema.org order). */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface FactHours {
  days: Weekday[]
  /** "09:00" */
  opens: string
  closes: string
}

export interface FactPlace {
  name?: string
  street: string
  locality: string
  region?: string
  postalCode?: string
  /** ISO 3166-1 alpha-2, e.g. "PT" */
  country: string
  geo?: { lat: number; lng: number }
  phone?: string
  hours?: FactHours[]
}

export interface FactService {
  name: string
  description?: string
  category?: string
  /** Price in `currency`; `priceTo` makes it a range, `from` says "from". */
  price?: number
  priceTo?: number
  from?: boolean
  /** "per hour", "per session" */
  unit?: string
}

export interface FactQA {
  q: string
  /** Self-contained: the answer names the business and the fact, so it reads right when quoted alone. */
  a: string
}

/** One guided question flow of the «Ask us» widget: a few taps from a symptom or need to an answer and a next step. */
export interface AskFlow {
  id: string
  /** The opening chip, e.g. "Where does it hurt?" */
  label: string
  question: string
  options: Array<{
    label: string
    /** Plain answer: which service, what it costs, what happens next. */
    answer: string
    /** Where the visitor goes next: the booking or quote form, with a prefill hint. */
    action?: { label: string; href: string }
  }>
}

export interface SiteFacts {
  name: string
  /** schema.org type: Dentist, LegalService, Restaurant, HealthClub, ExerciseGym, BeautySalon, ... */
  type: string
  /** One or two plain sentences: who, what, where. */
  description: string
  lang: string
  /** Other languages of the same page (hreflang); url only when they live at their own address. */
  languages?: Array<{ code: string; url?: string }>
  phone?: string
  email?: string
  /** The main place; `places` for a group with several. */
  place?: FactPlace
  places?: FactPlace[]
  areaServed?: string[]
  hours?: FactHours[]
  currency?: string
  /** "€€" or "€45–€690" */
  priceRange?: string
  services?: FactService[]
  faq?: FactQA[]
  /** The site's sections in page order, for llms.txt. */
  sections?: Array<{ id: string; title: string; summary?: string }>
  booking?: { label: string; href: string }
  /** About / trust: who runs it, credentials, registration numbers. */
  about?: { summary: string; people?: Array<{ name: string; role: string; bio?: string }>; credentials?: string[] }
  /** The business's own profiles elsewhere (Google, Instagram, a directory). Empty in the template. */
  sameAs?: string[]
  /** Extra schema.org objects for this niche: Menu, Event, Product, Course. */
  extraJsonLd?: Array<Record<string, unknown>>
  /** AI crawler policy. search: answer engines that cite the site; train: model-training crawlers. Both default on. */
  ai?: { search?: boolean; train?: boolean }
  /**
   * Which emergency number the «Ask us» widget gives when a question describes an emergency or a crisis.
   * Optional: without it the widget reads the country from `place`, else the currency, language or phone,
   * else it says "call your local emergency number". `line` and `crisis` override the country's own.
   */
  emergency?: { country?: string; line?: string; crisis?: string }
  /** The «Ask us» widget. Off when absent or `enabled: false`. */
  assistant?: {
    enabled: boolean
    greeting?: string
    flows?: AskFlow[]
    /** Set by Remix to the Pugi AI gateway route of the published site. Empty in templates: no keys, no calls. */
    endpoint?: string
  }
}

const DAY_SHORT = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
const DAY_LONG = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

/** "Mon–Fri 09:00–19:00, Sat 09:30–13:30" */
export function hoursText(hours: FactHours[] | undefined): string {
  if (!hours?.length) return ""
  return hours
    .map((h) => {
      const d = [...h.days].sort((a, b) => a - b)
      const run = d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1] + 1)
      const days = run ? `${DAY_SHORT[d[0]]}–${DAY_SHORT[d[d.length - 1]]}` : d.map((x) => DAY_SHORT[x]).join(", ")
      return `${days} ${h.opens}–${h.closes}`
    })
    .join(", ")
}

/** The days a business is closed, as words: "Closed Sunday." */
export function closedText(hours: FactHours[] | undefined): string {
  if (!hours?.length) return ""
  const open = new Set(hours.flatMap((h) => h.days))
  const closed = ([1, 2, 3, 4, 5, 6, 7] as Weekday[]).filter((d) => !open.has(d)).map((d) => DAY_LONG[d])
  if (!closed.length) return "Open every day."
  return `Closed ${closed.length === 1 ? closed[0] : `${closed.slice(0, -1).join(", ")} and ${closed[closed.length - 1]}`}.`
}

export function money(n: number, currency = "EUR", locale = "en"): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: n % 1 === 0 ? 0 : 2 }).format(n)
  } catch {
    return `${n} ${currency}`
  }
}

/** "from €85", "€90–€150", "free", "" */
export function priceText(s: FactService, currency?: string, locale?: string): string {
  if (s.price === undefined) return ""
  if (s.price === 0 && !s.priceTo) return "free"
  const a = money(s.price, currency, locale)
  const range = s.priceTo ? `${a}–${money(s.priceTo, currency, locale)}` : s.from ? `from ${a}` : a
  return s.unit ? `${range} ${s.unit}` : range
}

/** The address as people in that country write it: "Harrogate HG1 2RT", "Leicester, Leicestershire LE1 6RP", "Columbus, OH 43215", "1200-821 Lisboa". */
export function placeText(p: FactPlace | undefined): string {
  if (!p) return ""
  const c = p.country.toUpperCase()
  // A town and its county (or province) take a comma between them; Australia writes "Fitzroy VIC 3065" without one.
  if (c === "AU") return [p.street, [p.locality, p.region, p.postalCode].filter(Boolean).join(" ")].filter(Boolean).join(", ")
  if (c === "GB" || c === "IE" || c === "CA") return [p.street, [[p.locality, p.region].filter(Boolean).join(", "), p.postalCode].filter(Boolean).join(" ")].filter(Boolean).join(", ")
  if (c === "US") return [p.street, p.locality, [p.region, p.postalCode].filter(Boolean).join(" ")].filter(Boolean).join(", ")
  return [p.street, [p.postalCode, p.locality].filter(Boolean).join(" "), p.region].filter(Boolean).join(", ")
}

/**
 * The quotable fact sentences: who, what, where, when, how much, how to book. Plain sentences an answer
 * engine can lift as they are; the same lines open llms.txt and the page's «At a glance» block.
 */
/** Quote marks as the page's language writes them: “Book” in English, „Buchen“ in German, « Réserver » in French. */
export function quoted(text: string, locale = "en"): string {
  const lang = locale.toLowerCase().split("-")[0]
  if (lang === "de" || lang === "cs" || lang === "sk") return `„${text}“`
  if (lang === "fr") return `«\u00a0${text}\u00a0»`
  if (lang === "ru" || lang === "uk" || lang === "es" || lang === "pt" || lang === "it") return `«${text}»`
  if (lang === "pl" || lang === "nl" || lang === "ro" || lang === "hu") return `„${text}”`
  return `“${text}”`
}

export function factSentences(f: SiteFacts, locale = "en"): string[] {
  const out: string[] = [f.description.trim()]
  const place = f.place ?? f.places?.[0]
  if (f.places && f.places.length > 1) {
    out.push(`${f.name} has ${f.places.length} locations: ${f.places.map((p) => `${p.name ?? p.locality} (${placeText(p)})`).join("; ")}.`)
  } else if (place) {
    out.push(`${f.name} is at ${placeText(place)}.`)
  }
  if (f.areaServed?.length) out.push(`It serves ${f.areaServed.join(", ")}.`)
  const hours = f.hours ?? place?.hours
  if (hours?.length) out.push(`Opening hours: ${hoursText(hours)}. ${closedText(hours)}`)
  const priced = (f.services ?? []).filter((s) => s.price !== undefined).slice(0, 4)
  if (priced.length) out.push(`Prices: ${priced.map((s) => `${s.name} ${priceText(s, f.currency, locale)}`).join("; ")}.`)
  const contact = [f.phone && `call ${f.phone}`, f.email && `email ${f.email}`].filter(Boolean).join(" or ")
  if (f.booking) out.push(`To book, use ${quoted(f.booking.label, locale)} on the site${contact ? `, or ${contact}` : ""}.`)
  else if (contact) out.push(`To get in touch, ${contact}.`)
  return out
}

/** llms.txt (llmstxt.org): short. llms-full.txt: everything an assistant needs to answer about the business. */
export function llmsText(f: SiteFacts, siteUrl: string | undefined, full: boolean, locale = "en"): string {
  const link = (href: string) => (siteUrl && href.startsWith("#") ? `${siteUrl}/${href}` : siteUrl && href.startsWith("/") ? `${siteUrl}${href}` : href)
  const L: string[] = [`# ${f.name}`, "", `> ${f.description.trim()}`, ""]
  L.push("## Key facts", ...factSentences(f, locale).slice(1).map((s) => `- ${s}`), "")
  const places = f.places ?? (f.place ? [f.place] : [])
  if (places.length) {
    L.push("## Address and hours")
    for (const p of places) {
      L.push(`- ${p.name ?? f.name}: ${placeText(p)}${p.phone ? `, ${p.phone}` : ""}${p.hours ? `. ${hoursText(p.hours)}` : ""}`)
    }
    L.push("")
  }
  const services = f.services ?? []
  if (services.length) {
    L.push("## Services and prices")
    for (const s of full ? services : services.slice(0, 12)) {
      const p = priceText(s, f.currency, locale)
      L.push(`- ${s.name}${p ? `: ${p}` : ""}${full && s.description ? `. ${s.description}` : ""}`)
    }
    L.push("")
  }
  if (f.booking) L.push("## Booking", `- [${f.booking.label}](${link(f.booking.href)})${f.phone ? `, or call ${f.phone}` : ""}`, "")
  if (f.sections?.length) {
    L.push("## Pages")
    for (const s of f.sections) L.push(`- [${s.title}](${link(`#${s.id}`)})${s.summary ? `: ${s.summary}` : ""}`)
    L.push("")
  }
  if (f.faq?.length) {
    L.push("## Questions")
    for (const qa of full ? f.faq : f.faq.slice(0, 5)) L.push(`### ${qa.q}`, qa.a, "")
  }
  if (full && f.about) {
    L.push("## About", f.about.summary)
    for (const p of f.about.people ?? []) L.push(`- ${p.name}, ${p.role}${p.bio ? `: ${p.bio}` : ""}`)
    for (const c of f.about.credentials ?? []) L.push(`- ${c}`)
    L.push("")
  }
  if (!full && siteUrl) L.push(`Full details: ${siteUrl}/llms-full.txt`)
  return `${L.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`
}

function postal(p: FactPlace): Record<string, unknown> {
  return {
    "@type": "PostalAddress",
    streetAddress: p.street,
    addressLocality: p.locality,
    ...(p.region ? { addressRegion: p.region } : {}),
    ...(p.postalCode ? { postalCode: p.postalCode } : {}),
    addressCountry: p.country,
  }
}

const DAY_NAMES = DAY_LONG
function openingSpec(hours: FactHours[]): Array<Record<string, unknown>> {
  return hours.map((h) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: h.days.map((d) => DAY_NAMES[d]), opens: h.opens, closes: h.closes }))
}

/** The main schema.org record of the business (seo.json `jsonLd`) and the extra records (`extraJsonLd`). */
export function jsonLdOf(f: SiteFacts): { main: Record<string, unknown>; extra: Array<Record<string, unknown>> } {
  const place = f.place ?? f.places?.[0]
  const main: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": f.type,
    name: f.name,
    description: f.description,
    ...(f.phone ? { telephone: f.phone } : {}),
    ...(f.email ? { email: f.email } : {}),
    ...(place ? { address: postal(place) } : {}),
    ...(place?.geo ? { geo: { "@type": "GeoCoordinates", latitude: place.geo.lat, longitude: place.geo.lng } } : {}),
    ...(f.priceRange ? { priceRange: f.priceRange } : {}),
    ...(f.currency ? { currenciesAccepted: f.currency } : {}),
    ...(f.areaServed?.length ? { areaServed: f.areaServed.map((name) => ({ "@type": "Place", name })) } : {}),
    ...(f.sameAs?.length ? { sameAs: f.sameAs } : {}),
    ...((f.hours ?? place?.hours)?.length ? { openingHoursSpecification: openingSpec((f.hours ?? place?.hours)!) } : {}),
    ...(f.languages?.length ? { availableLanguage: [f.lang, ...f.languages.map((l) => l.code)] } : {}),
  }
  if (f.services?.length) {
    main.hasOfferCatalog = {
      "@type": "OfferCatalog",
      name: "Services",
      itemListElement: f.services.map((s) => ({
        "@type": "Offer",
        itemOffered: { "@type": "Service", name: s.name, ...(s.description ? { description: s.description } : {}) },
        ...(s.price !== undefined
          ? s.priceTo || s.from
            ? { priceSpecification: { "@type": "PriceSpecification", minPrice: s.price, ...(s.priceTo ? { maxPrice: s.priceTo } : {}), priceCurrency: f.currency } }
            : { price: s.price, priceCurrency: f.currency }
          : {}),
      })),
    }
  }
  if (f.about?.people?.length) {
    main.employee = f.about.people.map((p) => ({ "@type": "Person", name: p.name, jobTitle: p.role }))
  }
  const extra: Array<Record<string, unknown>> = []
  if (f.places && f.places.length > 1) {
    for (const p of f.places) {
      extra.push({
        "@type": f.type,
        name: p.name ?? f.name,
        parentOrganization: { "@type": "Organization", name: f.name },
        address: postal(p),
        ...(p.phone ? { telephone: p.phone } : {}),
        ...(p.geo ? { geo: { "@type": "GeoCoordinates", latitude: p.geo.lat, longitude: p.geo.lng } } : {}),
        ...(p.hours?.length ? { openingHoursSpecification: openingSpec(p.hours) } : {}),
      })
    }
  }
  if (f.faq?.length) {
    extra.push({
      "@type": "FAQPage",
      mainEntity: f.faq.map((qa) => ({ "@type": "Question", name: qa.q, acceptedAnswer: { "@type": "Answer", text: qa.a } })),
    })
  }
  extra.push(...(f.extraJsonLd ?? []))
  return { main, extra }
}
