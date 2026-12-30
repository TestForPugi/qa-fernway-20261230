import { useMemo, useState, type FormEvent, type ReactNode } from "react"
import { CalendarCheck, Check, Plus } from "@phosphor-icons/react"
import { SubmitButton, toast, type SubmitState } from "@/components/fx"
import { RedFlagAlert, useRedFlag } from "@/lib/red-flag-field"
import { site, type Team } from "../site.config"
import { StylistSticker } from "../components/StylistSticker"
import {
  bookingDays,
  confirmBooking,
  daySlots,
  eligible,
  formatDay,
  formatDuration,
  formatTime,
  money,
  segments,
  totals,
  validateDetails,
  type Details,
} from "./booking-logic"
import type { Step, Visit } from "./visit"

const STEPS: { n: Step; label: string }[] = [
  { n: 1, label: "Services" },
  { n: 2, label: "Stylist" },
  { n: 3, label: "Time" },
  { n: 4, label: "Your details" },
]

const TEAM_LABEL: Record<Team, string> = { hair: "Hair", nails: "Nails" }

function nameOf(id?: string) {
  return site.team.find((p) => p.id === id)?.name ?? "Any available"
}

export function BookingPanel({ visit, today = new Date() }: { visit: Visit; today?: Date }) {
  const t = totals(site, visit.ids)
  const parts = segments(site, visit.ids)
  const days = useMemo(() => bookingDays(site, today), [today])
  const date = visit.date ?? days.find((d) => d.open)?.iso ?? days[0].iso
  const slots = useMemo(() => daySlots(site, visit.ids, visit.choices, date, today), [visit.ids, visit.choices, date, today])
  const chosen = slots.find((s) => s.start === visit.start && s.available)
  const [details, setDetails] = useState<Details>({ name: "", phone: "", email: "", note: "" })
  const [errors, setErrors] = useState<Partial<Record<keyof Details, string>>>({})
  const noteFlag = useRedFlag(details.note)
  const [state, setState] = useState<SubmitState>("idle")

  const canReach = (n: Step) => n === 1 || (t.services.length > 0 && (n <= 3 || Boolean(chosen)))

  function submit(e: FormEvent) {
    e.preventDefault()
    // A note that describes an emergency: the emergency number under it, and no booking.
    if (noteFlag) {
      document.getElementById("b-note")?.focus()
      return
    }
    const found = validateDetails(details)
    setErrors(found)
    if (Object.keys(found).length || !chosen) {
      setState("error")
      window.setTimeout(() => setState("idle"), 1200)
      return
    }
    setState("loading")
    window.setTimeout(() => {
      const booking = confirmBooking(site, visit.ids, date, chosen, details)
      visit.setBooking(booking)
      setState("success")
      toast({ title: "Booked", body: `${formatDay(booking.date)} at ${formatTime(booking.start)}`, tone: "success" })
    }, 650)
  }

  if (visit.booking) {
    const b = visit.booking
    return (
      <div className="rounded-[2rem] bg-[var(--paper)] p-6 text-[var(--plum)] md:p-12" role="status" aria-live="polite" data-testid="confirmation">
        <div className="grid gap-10 md:grid-cols-[1.1fr_1fr]">
          <div>
            <span className="sticker inline-grid h-16 w-16 -rotate-6 place-items-center rounded-full bg-[var(--butter)]">
              <CalendarCheck size={30} weight="bold" aria-hidden="true" />
            </span>
            <h3 className="plume-display mt-6 text-[clamp(2.8rem,6vw,5rem)]">You’re booked, {b.name.split(" ")[0]}.</h3>
            <p className="mt-5 max-w-md text-lg leading-relaxed">
              We sent the details to {b.email} and will text {b.phone} the day before. Booking reference <strong>{b.ref}</strong>.
            </p>
            <button type="button" onClick={visit.reset} className="plume-focus mt-8 inline-flex h-12 items-center rounded-full border-2 border-[var(--plum)] px-6 font-semibold hover:bg-[var(--blush)]">
              Book another visit
            </button>
          </div>
          <dl className="sticker grid gap-4 self-start rounded-[1.5rem] bg-[var(--blush)] p-6 text-[17px]">
            <div>
              <dt className="text-sm opacity-70">When</dt>
              <dd className="plume-roman text-2xl" data-testid="confirmed-when">
                {formatDay(b.date)}, {formatTime(b.start)}
              </dd>
              <dd className="text-[15px]">until about {formatTime(b.end)}</dd>
            </div>
            <div>
              <dt className="text-sm opacity-70">With</dt>
              <dd>{(Object.keys(b.assignment) as Team[]).map((team) => `${nameOf(b.assignment[team])} (${TEAM_LABEL[team].toLowerCase()})`).join(", then ")}</dd>
            </div>
            <div>
              <dt className="text-sm opacity-70">Services</dt>
              {b.services.map((s) => (
                <dd key={s.id} className="flex justify-between gap-4">
                  <span>{s.name}</span>
                  <span className="tabular-nums">{money(s.price)}</span>
                </dd>
              ))}
            </div>
            <div className="flex items-baseline justify-between border-t-2 border-[var(--plum)] pt-3">
              <dt className="font-semibold">Pay at the salon</dt>
              <dd className="plume-roman text-2xl tabular-nums">{money(b.total)}</dd>
            </div>
          </dl>
        </div>
      </div>
    )
  }

  return (
    <div className="grid overflow-hidden rounded-[2rem] bg-[var(--paper)] text-[var(--plum)] md:grid-cols-[280px_1fr]">
      <ol className="no-scrollbar flex gap-1 overflow-x-auto border-b-2 border-[var(--blush-deep)] p-3 md:flex-col md:gap-2 md:border-b-0 md:border-r-2 md:p-6">
        {STEPS.map((s) => {
          const active = visit.step === s.n
          const summary =
            s.n === 1 ? (t.services.length ? `${t.services.length} picked, ${money(t.price)}` : "Pick at least one")
            : s.n === 2 ? (parts.length ? parts.map((p) => nameOf(visit.choices[p.team] === "any" ? undefined : visit.choices[p.team])).join(" + ") : "")
            : s.n === 3 ? (chosen ? `${formatDay(date, "short")}, ${formatTime(chosen.start)}` : "")
            : ""
          return (
            <li key={s.n} className="shrink-0">
              <button
                type="button"
                disabled={!canReach(s.n)}
                aria-current={active ? "step" : undefined}
                onClick={() => visit.setStep(s.n)}
                className={`plume-focus flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors disabled:opacity-45 md:py-3 ${active ? "bg-[var(--butter)]" : "hover:bg-[var(--blush)]"}`}
              >
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 border-[var(--plum)] text-sm font-bold ${active ? "bg-[var(--plum)] text-[var(--butter)]" : ""}`}>{s.n}</span>
                <span className="min-w-0">
                  <span className="block font-semibold">{s.label}</span>
                  {summary && <span className="hidden truncate text-sm opacity-75 md:block">{summary}</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="min-h-[520px] p-5 md:p-10">
        {visit.step === 1 && (
          <div>
            <h3 className="plume-roman text-3xl">What are we doing?</h3>
            <p className="mt-2 opacity-80">Hair and nails in one visit run back to back: hair first, then nails.</p>
            <div className="mt-6 grid gap-6 md:grid-cols-3">
              {site.serviceGroups.map((g) => (
                <fieldset key={g.id}>
                  <legend className="mb-3 font-semibold">{g.label}</legend>
                  <div className="flex flex-wrap gap-2">
                    {site.services
                      .filter((s) => s.group === g.id)
                      .map((s) => {
                        const on = visit.ids.includes(s.id)
                        return (
                          <button
                            key={s.id}
                            type="button"
                            aria-pressed={on}
                            onClick={() => visit.toggle(s.id)}
                            className={`plume-focus inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-[var(--plum)] px-3.5 text-[15px] font-medium transition-colors ${on ? "bg-[var(--plum)] text-[var(--butter)]" : "hover:bg-[var(--blush)]"}`}
                          >
                            {on ? <Check size={14} weight="bold" aria-hidden="true" /> : <Plus size={14} weight="bold" aria-hidden="true" />}
                            {s.name}
                            <span className="opacity-75">{money(s.price)}</span>
                          </button>
                        )
                      })}
                  </div>
                </fieldset>
              ))}
            </div>
            <StepFoot
              text={t.services.length ? `${formatDuration(t.minutes)}, ${money(t.price)}` : "Pick at least one service"}
              next="Choose a stylist"
              disabled={!t.services.length}
              onNext={() => visit.setStep(2)}
            />
          </div>
        )}

        {visit.step === 2 && (
          <div>
            <h3 className="plume-roman text-3xl">Who would you like?</h3>
            <p className="mt-2 opacity-80">“Any available” shows the most times. We only list people who do everything you picked.</p>
            {parts.map((part) => {
              const pool = eligible(site, part)
              const current = visit.choices[part.team] ?? "any"
              return (
                <fieldset key={part.team} className="mt-7">
                  <legend className="font-semibold">
                    {TEAM_LABEL[part.team]}: {part.services.map((s) => s.name).join(", ")}
                  </legend>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <Option checked={current === "any"} onSelect={() => visit.choose(part.team, "any")} name={`who-${part.team}`} title="Any available" sub={`${pool.length} people can do this`} />
                    {pool.map((p) => (
                      <Option
                        key={p.id}
                        checked={current === p.id}
                        onSelect={() => visit.choose(part.team, p.id)}
                        name={`who-${part.team}`}
                        title={p.name}
                        sub={p.role}
                        icon={<StylistSticker person={p} index={site.team.indexOf(p)} size={44} />}
                      />
                    ))}
                  </div>
                </fieldset>
              )
            })}
            <StepFoot text={formatDuration(t.minutes)} next="Pick a time" onNext={() => visit.setStep(3)} />
          </div>
        )}

        {visit.step === 3 && (
          <div>
            <h3 className="plume-roman text-3xl">When suits you?</h3>
            <div className="no-scrollbar -mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-2" role="radiogroup" aria-label="Day">
              {days.map((d) => {
                const on = d.iso === date
                return (
                  <button
                    key={d.iso}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={!d.open}
                    onClick={() => {
                      visit.setDate(d.iso)
                      visit.setStart(null)
                    }}
                    className={`plume-focus flex min-h-[64px] w-[76px] shrink-0 flex-col items-center justify-center rounded-2xl border-2 border-[var(--plum)] text-sm transition-colors disabled:border-dashed disabled:opacity-40 ${on ? "bg-[var(--plum)] text-[var(--butter)]" : "hover:bg-[var(--blush)]"}`}
                  >
                    <span className="font-medium">{d.date.toLocaleDateString("en-US", { weekday: "short" })}</span>
                    <span className="plume-roman text-xl">{d.date.getDate()}</span>
                    {!d.open && <span className="text-[11px]">Closed</span>}
                  </button>
                )
              })}
            </div>
            <p className="mt-5 font-semibold">{formatDay(date)}</p>
            {slots.some((s) => s.available) ? (
              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6" role="radiogroup" aria-label="Start time">
                {slots.map((s) => {
                  const on = visit.start === s.start && s.available
                  return (
                    <button
                      key={s.start}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      disabled={!s.available}
                      aria-label={`${formatTime(s.start)}${s.available ? "" : ", taken"}`}
                      onClick={() => visit.setStart(s.start)}
                      className={`plume-focus h-11 rounded-full border-2 text-[15px] font-medium tabular-nums transition-colors ${on ? "border-[var(--plum)] bg-[var(--butter)]" : "border-[var(--blush-deep)] hover:border-[var(--plum)]"} ${s.available ? "" : "slot-taken"}`}
                    >
                      {formatTime(s.start)}
                    </button>
                  )
                })}
              </div>
            ) : (
              <p className="mt-3 rounded-2xl bg-[var(--blush)] p-4">No free time this day for {formatDuration(t.minutes)}. Try another day or switch to “Any available”.</p>
            )}
            <StepFoot
              text={chosen ? `With ${(Object.keys(chosen.assignment ?? {}) as Team[]).map((k) => nameOf(chosen.assignment?.[k])).join(", then ")}` : "Pick a start time"}
              next="Add your details"
              disabled={!chosen}
              onNext={() => visit.setStep(4)}
            />
          </div>
        )}

        {visit.step === 4 && chosen && (
          <form onSubmit={submit} noValidate>
            <h3 className="plume-roman text-3xl">Last thing: who’s coming?</h3>
            <p className="mt-2 opacity-80">
              {formatDay(date)} at {formatTime(chosen.start)}, {formatDuration(t.minutes)}, {money(t.price)} paid at the salon.
            </p>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <Field label="Name" id="b-name" value={details.name} error={errors.name} autoComplete="name" onChange={(v) => setDetails({ ...details, name: v })} />
              <Field label="Mobile" id="b-phone" type="tel" value={details.phone} error={errors.phone} autoComplete="tel" onChange={(v) => setDetails({ ...details, phone: v })} />
              <Field label="Email" id="b-email" type="email" value={details.email} error={errors.email} autoComplete="email" onChange={(v) => setDetails({ ...details, email: v })} />
              <div>
                <Field label="Anything we should know? (optional)" id="b-note" value={details.note} onChange={(v) => setDetails({ ...details, note: v })} />
                <RedFlagAlert hit={noteFlag} />
              </div>
            </div>
            <p className="mt-5 text-[15px] opacity-80">{site.policies[0].body}</p>
            <div className="mt-6 flex justify-end">
              <SubmitButton state={state} sendingLabel="Booking" doneLabel="Booked" errorLabel="Check the fields" className="h-14 bg-[var(--plum)] px-8 text-lg text-[var(--butter)]">
                Book {formatDay(date, "short")}, {formatTime(chosen.start)}
              </SubmitButton>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}

function StepFoot({ text, next, disabled, onNext }: { text: string; next: string; disabled?: boolean; onNext: () => void }) {
  return (
    <div className="mt-8 flex flex-col gap-3 border-t-2 border-[var(--blush-deep)] pt-5 sm:flex-row sm:items-center sm:justify-between">
      <p className="font-medium">{text}</p>
      <button
        type="button"
        disabled={disabled}
        onClick={onNext}
        className="plume-focus inline-flex h-12 items-center justify-center rounded-full bg-[var(--plum)] px-6 font-semibold text-[var(--butter)] transition-opacity disabled:opacity-40"
      >
        {next}
      </button>
    </div>
  )
}

function Option({ checked, onSelect, name, title, sub, icon }: { checked: boolean; onSelect: () => void; name: string; title: string; sub: string; icon?: ReactNode }) {
  return (
    <label className={`flex min-h-[72px] cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-[var(--berry)] ${checked ? "border-[var(--plum)] bg-[var(--butter)]" : "border-[var(--blush-deep)] hover:border-[var(--plum)]"}`}>
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="sr-only" />
      {icon ?? (
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 border-dashed border-[var(--plum)] text-lg" aria-hidden="true">
          ?
        </span>
      )}
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="block text-sm opacity-75">{sub}</span>
      </span>
    </label>
  )
}

function Field({ label, id, value, onChange, error, type = "text", autoComplete }: { label: string; id: string; value: string; onChange: (v: string) => void; error?: string; type?: string; autoComplete?: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        autoComplete={autoComplete}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? `${id}-err` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={`plume-focus h-12 w-full rounded-xl border-2 bg-white px-4 text-base ${error ? "border-[var(--berry)]" : "border-[var(--blush-deep)] focus:border-[var(--plum)]"}`}
      />
      {error && (
        <p id={`${id}-err`} className="mt-1.5 text-sm font-medium text-[var(--berry)]">
          {error}
        </p>
      )}
    </div>
  )
}
