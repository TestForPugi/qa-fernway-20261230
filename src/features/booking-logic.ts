import type { Service, ServiceGroupId, SiteConfig, Stylist, Team } from "../site.config"

/** Who the client wants for one part of the visit: a stylist's id, or "any" free one. */
export type Choice = string | "any"
export type Choices = Partial<Record<Team, Choice>>

export interface Segment {
  team: Team
  groups: ServiceGroupId[]
  services: Service[]
  minutes: number
}

export interface Slot {
  /** Minutes after midnight. */
  start: number
  available: boolean
  /** Which stylist takes each part, when available. */
  assignment?: Partial<Record<Team, string>>
}

export interface Booking {
  ref: string
  date: string
  start: number
  end: number
  services: Service[]
  total: number
  minutes: number
  assignment: Partial<Record<Team, string>>
  name: string
  phone: string
  email: string
  note: string
}

const TEAM_ORDER: Team[] = ["hair", "nails"]

export function pickServices(config: SiteConfig, ids: string[]): Service[] {
  return config.services.filter((s) => ids.includes(s.id))
}

export function totals(config: SiteConfig, ids: string[]) {
  const services = pickServices(config, ids)
  return {
    services,
    price: services.reduce((sum, s) => sum + s.price, 0),
    minutes: services.reduce((sum, s) => sum + s.minutes, 0),
  }
}

/** The visit split into the parts different teams do, hair first, then nails. */
export function segments(config: SiteConfig, ids: string[]): Segment[] {
  const services = pickServices(config, ids)
  const teamOf = (g: ServiceGroupId) => config.serviceGroups.find((x) => x.id === g)?.team ?? "hair"
  return TEAM_ORDER.map((team) => {
    const own = services.filter((s) => teamOf(s.group) === team)
    return { team, services: own, groups: [...new Set(own.map((s) => s.group))], minutes: own.reduce((n, s) => n + s.minutes, 0) }
  }).filter((s) => s.services.length > 0)
}

export function eligible(config: SiteConfig, segment: Pick<Segment, "team" | "groups">): Stylist[] {
  return config.team.filter((p) => p.team === segment.team && segment.groups.every((g) => p.groups.includes(g)))
}

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(y, m - 1, d)
}

/** The next days the calendar shows, with whether the salon is open. */
export function bookingDays(config: SiteConfig, today: Date) {
  return Array.from({ length: config.business.bookDaysAhead }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)
    const hours = config.business.schedule[d.getDay() as 0]
    return { iso: toISO(d), date: d, open: hours !== null }
  })
}

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** A stylist's existing appointments, as busy half-hour blocks (made up, the same every time for one day). */
export function isBusy(stylistId: string, iso: string, minute: number): boolean {
  const block = Math.floor(minute / 30)
  return hash(`${stylistId}|${iso}|${block}`) % 100 < 30
}

export function isFree(_config: SiteConfig, stylist: Stylist, iso: string, start: number, minutes: number): boolean {
  if (stylist.daysOff.includes(fromISO(iso).getDay())) return false
  for (let m = start; m < start + minutes; m += 30) if (isBusy(stylist.id, iso, m)) return false
  return true
}

/** Every start time of one day, with who would take each part of the visit. */
export function daySlots(config: SiteConfig, ids: string[], choices: Choices, iso: string, now?: Date): Slot[] {
  const hours = config.business.schedule[fromISO(iso).getDay() as 0]
  const parts = segments(config, ids)
  const total = parts.reduce((n, p) => n + p.minutes, 0)
  if (!hours || total === 0) return []
  const [open, close] = hours
  const earliest = now && toISO(now) === iso ? now.getHours() * 60 + now.getMinutes() + 60 : 0
  const out: Slot[] = []
  for (let start = open * 60; start + total <= close * 60; start += config.business.slotMinutes) {
    if (start < earliest) {
      out.push({ start, available: false })
      continue
    }
    let at = start
    const assignment: Partial<Record<Team, string>> = {}
    let ok = true
    for (const part of parts) {
      const choice = choices[part.team] ?? "any"
      const pool = choice === "any" ? eligible(config, part) : eligible(config, part).filter((p) => p.id === choice)
      const free = pool.find((p) => isFree(config, p, iso, at, part.minutes))
      if (!free) {
        ok = false
        break
      }
      assignment[part.team] = free.id
      at += part.minutes
    }
    out.push(ok ? { start, available: true, assignment } : { start, available: false })
  }
  return out
}

export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}

export function formatDay(iso: string, style: "short" | "long" = "long"): string {
  return fromISO(iso).toLocaleDateString("en-US", style === "long" ? { weekday: "long", month: "long", day: "numeric" } : { weekday: "short", day: "numeric" })
}

export function money(n: number): string {
  return `$${n.toLocaleString("en-US")}`
}

export interface Details {
  name: string
  phone: string
  email: string
  note: string
}

export function validateDetails(d: Details): Partial<Record<keyof Details, string>> {
  const errors: Partial<Record<keyof Details, string>> = {}
  if (d.name.trim().length < 2) errors.name = "Add your name so we know who to greet."
  if (d.phone.replace(/\D/g, "").length < 10) errors.phone = "Add a 10-digit phone number for the reminder text."
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) errors.email = "Add an email like name@example.com for the confirmation."
  return errors
}

export function confirmBooking(config: SiteConfig, ids: string[], iso: string, slot: Slot, details: Details): Booking {
  if (!slot.available || !slot.assignment) throw new Error("That time is taken")
  const t = totals(config, ids)
  return {
    ref: `PL-${(hash(`${iso}|${slot.start}|${ids.join(",")}|${details.email}`) % 9000) + 1000}`,
    date: iso,
    start: slot.start,
    end: slot.start + t.minutes,
    services: t.services,
    total: t.price,
    minutes: t.minutes,
    assignment: slot.assignment,
    name: details.name.trim(),
    phone: details.phone.trim(),
    email: details.email.trim(),
    note: details.note.trim(),
  }
}

export function scheduleLines(config: SiteConfig): { days: string; hours: string }[] {
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
  const order = [1, 2, 3, 4, 5, 6, 0] as const
  const fmt = (h: number) => (h === 12 ? "12 pm" : h > 12 ? `${h - 12} pm` : `${h} am`)
  const label = (v: [number, number] | null) => (v ? `${fmt(v[0])} to ${fmt(v[1])}` : "Closed")
  const lines: { days: string[]; hours: string }[] = []
  for (const d of order) {
    const hours = label(config.business.schedule[d])
    const last = lines[lines.length - 1]
    if (last && last.hours === hours) last.days.push(names[d])
    else lines.push({ days: [names[d]], hours })
  }
  return lines.map((l) => ({ days: l.days.length > 1 ? `${l.days[0]} to ${l.days[l.days.length - 1]}` : l.days[0], hours: l.hours }))
}
