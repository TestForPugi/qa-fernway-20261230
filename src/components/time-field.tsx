// Pugi: a time field in the SITE's language. Keep this file.
// A browser's own time box shows 12h or 24h, and its own words, by the visitor's
// BROWSER language, whatever <html lang> says. This one lists the slots in the
// page's language (Intl: en-US "8:00 AM", ru "8:00") and keeps `HH:MM`.
//   <TimeField name="time" label="Time" min="09:00" max="18:00" />   inside a form
//   <TimeField value={hhmm} onChange={setHhmm} step={900} />          controlled
// With `name`, a hidden <select> carries the value, so FormData and the site's form
// send one `HH:MM` value under its label. A date is `DateField` (./date-field).
import { useEffect, useState } from "react"

/** The page's language: the prop, else <html lang>, else English. */
export function pageLang(lang?: string): string {
  const own = lang?.trim()
  if (own) return own
  if (typeof document !== "undefined" && document.documentElement.lang.trim()) return document.documentElement.lang.trim()
  return "en"
}

// Typed loosely on purpose: `calendar` is newer than some TS libs.
const options = (o: Record<string, string | boolean>) => o as Intl.DateTimeFormatOptions

/** A formatter in `lang`, Gregorian and UTC; English when the tag is not valid. */
function formatter(lang: string, o: Record<string, string | boolean>): Intl.DateTimeFormat {
  const all = options({ ...o, calendar: "gregory", timeZone: "UTC" })
  try {
    return new Intl.DateTimeFormat(lang, all)
  } catch {
    return new Intl.DateTimeFormat("en", all)
  }
}

const pad2 = (n: number) => String(n).padStart(2, "0")

/** "HH:MM" -> minutes after midnight, or undefined. */
function minutesOf(hhmm: string | undefined): number | undefined {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm ?? "")
  if (!m) return undefined
  const h = Number(m[1])
  const mm = Number(m[2])
  return h < 24 && mm < 60 ? h * 60 + mm : undefined
}

const hhmm = (minutes: number) => `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`

/** Whether "HH:MM" is a time inside [min, max]. */
export function timeInRange(value: string | undefined, min = "00:00", max = "23:59"): boolean {
  const t = minutesOf(value)
  return t !== undefined && t >= (minutesOf(min) ?? 0) && t <= (minutesOf(max) ?? 23 * 60 + 59)
}

/**
 * The times a field offers, every `step` seconds from min to max. A current value
 * OFF the grid but inside the range stays listed (08:07 in a 15-minute field); one
 * OUTSIDE the range never is -- keeping a value between grid steps never lifts the bounds.
 */
export function timeSlots(min = "00:00", max = "23:59", step = 900, current?: string): string[] {
  const lo = minutesOf(min) ?? 0
  const hi = minutesOf(max) ?? 23 * 60 + 59
  const every = Math.max(1, Math.round(step / 60))
  const out: string[] = []
  for (let t = lo; t <= hi; t += every) out.push(hhmm(t))
  const now = minutesOf(current)
  if (now !== undefined && timeInRange(current, min, max) && !out.includes(hhmm(now))) {
    out.push(hhmm(now))
    out.sort()
  }
  return out
}

/** A time as the language says it (en-US "8:00 AM", ru "8:00"). */
export function timeLabel(lang: string, value: string): string {
  const t = minutesOf(value) ?? 0
  return formatter(lang, { hour: "numeric", minute: "2-digit" }).format(new Date(Date.UTC(2001, 0, 1, Math.floor(t / 60), t % 60)))
}

type TimeFieldProps = {
  name?: string
  label?: string
  id?: string
  value?: string
  defaultValue?: string
  onChange?: (hhmm: string) => void
  min?: string
  max?: string
  /** Seconds between slots, as the browser's time box counts them; 900 = every 15 minutes. */
  step?: number
  required?: boolean
  lang?: string
  className?: string
}

export function TimeField({ name, label, id, value, defaultValue, onChange, min = "00:00", max = "23:59", step = 900, required, lang, className = "" }: TimeFieldProps) {
  const [locale] = useState(() => pageLang(lang))
  const [own, setOwn] = useState(defaultValue ?? "")
  const raw = value ?? own
  // A time outside [min, max] (from the start, or after the bounds moved) is not
  // the field's value: it is cleared, as DateField clears a part the range rules out.
  const current = raw && timeInRange(raw, min, max) ? raw : ""
  const set = (next: string) => {
    if (value === undefined) setOwn(next)
    onChange?.(next)
  }
  useEffect(() => {
    if (raw && !current) set("")
  }, [raw, current])
  return (
    <>
      <select id={id} aria-label={label} required={required} className={className} value={current} onChange={(e) => set(e.target.value)}>
        <option value="">—</option>
        {timeSlots(min, max, step, current || undefined).map((t) => (
          <option key={t} value={t}>
            {timeLabel(locale, t)}
          </option>
        ))}
      </select>
      {name ? (
        <select name={name} data-label={label ?? name} hidden aria-hidden="true" tabIndex={-1} value={current} onChange={() => undefined}>
          <option value={current}>{current}</option>
        </select>
      ) : null}
    </>
  )
}
