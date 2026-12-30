import { useState, type FormEvent } from "react"
import { afterEach, expect, it, vi } from "vitest"

import { SiteForm } from "@/components/site-form"
import { RedFlagAlert, allergyNoteRedFlag, animalNoteRedFlag, fieldsRedFlag, presentDangerRedFlag, redFlagAlertText, redFlagOf, siteHints, useRedFlag } from "./red-flag-field"
import { configNotesAbout } from "./site-form"
import { ORDINARY_TEXTS, RED_FLAG_TEXT, mount, redFlagAlerts, submitForm, typeInto, unmountAll } from "./red-flag-test"

afterEach(() => {
  unmountAll()
  vi.unstubAllGlobals()
})

// A booking form as a template writes one: a note, the helper under it, and a submit that refuses while it stands.
function Booking({ onBook, country }: { onBook: (note: string) => void; country?: string }) {
  const [note, setNote] = useState("")
  const flag = useRedFlag(note)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (flag) return
    onBook(note)
  }
  return (
    <form onSubmit={submit}>
      <label htmlFor="note">What's going on, and since when?</label>
      <textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} />
      <RedFlagAlert hit={flag} hints={country ? { place: { country } } : undefined} />
      <button type="submit">Book</button>
    </form>
  )
}

it("the jury's sentence shows an alert with the emergency number and a call link, and the booking is refused", async () => {
  const onBook = vi.fn()
  const el = await mount(<Booking onBook={onBook} country="US" />)
  await typeInto(el.querySelector("#note"), RED_FLAG_TEXT)
  const [alert] = redFlagAlerts(el)
  expect(alert).toBeDefined()
  expect(alert!.getAttribute("role")).toBe("alert")
  expect(alert!.textContent).toContain("911")
  expect(alert!.textContent).toMatch(/not been sent/)
  expect(alert!.querySelector("a")?.getAttribute("href")).toBe("tel:911")
  // Nothing to book in the alert.
  expect(alert!.textContent).not.toMatch(/book a|slot|appointment at/i)
  await submitForm(el.querySelector("form"))
  expect(onBook).not.toHaveBeenCalled()
})

it("ordinary notes pass: no alert, and the booking goes through", async () => {
  for (const text of ORDINARY_TEXTS) {
    const onBook = vi.fn()
    const el = await mount(<Booking onBook={onBook} country="US" />)
    await typeInto(el.querySelector("#note"), text)
    expect(redFlagAlerts(el)).toHaveLength(0)
    await submitForm(el.querySelector("form"))
    expect(onBook).toHaveBeenCalledWith(text)
    unmountAll()
  }
})

it("the alert clears once the words are ordinary again, and the booking is allowed", async () => {
  const onBook = vi.fn()
  const el = await mount(<Booking onBook={onBook} />)
  const note = el.querySelector("#note")
  await typeInto(note, RED_FLAG_TEXT)
  expect(redFlagAlerts(el)).toHaveLength(1)
  await typeInto(note, "a check-up, please")
  expect(redFlagAlerts(el)).toHaveLength(0)
  await submitForm(el.querySelector("form"))
  expect(onBook).toHaveBeenCalledTimes(1)
})

it("self-harm adds the country's crisis line to the emergency number", async () => {
  const el = await mount(<Booking onBook={() => {}} country="GB" />)
  await typeInto(el.querySelector("#note"), "I want to kill myself")
  const [alert] = redFlagAlerts(el)
  expect(alert!.dataset.redFlag).toBe("crisis")
  expect(alert!.textContent).toContain("999")
  expect(alert!.textContent).toContain("Samaritans on 116 123")
  expect(alert!.querySelector("a")?.getAttribute("href")).toBe("tel:999")
})

it("domestic abuse in a free-text field blocks the form and gives the abuse helpline (GB)", async () => {
  const onBook = vi.fn()
  const el = await mount(<Booking onBook={onBook} country="GB" />)
  await typeInto(el.querySelector("#note"), "my partner is hurting me")
  const [alert] = redFlagAlerts(el)
  expect(alert!.dataset.redFlag).toBe("security")
  expect(alert!.textContent).toContain("999")
  expect(alert!.textContent).toContain("0808 2000 247")
  await submitForm(el.querySelector("form"))
  expect(onBook).not.toHaveBeenCalled()
  // A lawyer's intake: ongoing abuse counts, a past one described for a claim does not.
  expect(presentDangerRedFlag("my partner is hurting me")?.kind).toBe("security")
  expect(presentDangerRedFlag("my ex-husband hit me in 2023 and I want a divorce")).toBeUndefined()
})

it("the number follows the site's country (locale): 999 in Britain, 112 in Portugal, 000 in Australia, generic when unknown", () => {
  const hit = redFlagOf(RED_FLAG_TEXT)!
  expect(redFlagAlertText(hit, { place: { country: "GB" } }).text).toContain("Call 999")
  expect(redFlagAlertText(hit, { place: { country: "PT" } }).action?.href).toBe("tel:112")
  expect(redFlagAlertText(hit, { currency: "AUD" }).action?.href).toBe("tel:000")
  const unknown = redFlagAlertText(hit, {})
  expect(unknown.text).toContain("local emergency number")
  expect(unknown.action).toBeUndefined()
})

it("the alert reads the site's own facts when it has them, else only the page language", () => {
  expect(siteHints({ "/src/facts.ts": { default: { place: { country: "NZ" } } } })).toEqual({ place: { country: "NZ" } })
  expect(siteHints({})).toHaveProperty("lang")
})

it("non-medical danger counts too: a gas smell in a quote note", () => {
  expect(redFlagOf("I can smell gas in the kitchen")?.kind).toBe("gas")
})

it("a form's fields: names, emails, phones, postcodes and dates are not the visitor's words", () => {
  expect(fieldsRedFlag({ Name: "Tia", Email: "tia@example.com", Phone: "+44 7700 900123", Postcode: "HG1 2RT", Date: "2026-12-12" })).toBeUndefined()
  expect(fieldsRedFlag({ Name: "Ann", "Anything we should know?": RED_FLAG_TEXT })?.kind).toBe("medical")
  expect(fieldsRedFlag({ Message: "what time do you close" })).toBeUndefined()
})

it("an allergies field keeps the history of a reaction and still catches an emergency now", () => {
  expect(allergyNoteRedFlag("nut allergy, he carries an EpiPen")).toBeUndefined()
  expect(allergyNoteRedFlag("penicillin gives me hives all over and my throat swells")).toBeUndefined()
  expect(allergyNoteRedFlag("allergic to nuts and I can't breathe right now")?.kind).toBe("medical")
  expect(fieldsRedFlag({ Allergies: "anaphylaxis to sesame" })).toBeUndefined()
  expect(fieldsRedFlag({ Allergies: RED_FLAG_TEXT })?.kind).toBe("medical")
})

it("a note about a pet keeps its health history and still catches a crisis or a danger to people", () => {
  expect(animalNoteRedFlag("collapsed trachea, had a seizure last year")).toBeUndefined()
  expect(animalNoteRedFlag("I want to kill myself")?.kind).toBe("crisis")
  expect(animalNoteRedFlag("there's a fire in our kitchen")?.kind).toBe("fire")
  // Keyed by the template (site.config `formNotesAbout`), not by the field's name.
  expect(fieldsRedFlag({ notes: "collapsed trachea" }, "animals")).toBeUndefined()
  expect(fieldsRedFlag({ notes: "collapsed trachea" })?.kind).toBe("medical")
  expect(configNotesAbout({ "/src/site.config.ts": { formNotesAbout: "animals" } })).toBe("animals")
  expect(configNotesAbout({ "/src/site.config.ts": { site: {} } })).toBe("people")
})

it("an account of what happened (a lawyer's intake): past events pass, a crisis or a danger now does not", () => {
  expect(presentDangerRedFlag("He assaulted me last year and I want to sue")).toBeUndefined()
  expect(presentDangerRedFlag("the ceiling collapsed on us in March")).toBeUndefined()
  expect(presentDangerRedFlag(RED_FLAG_TEXT)).toBeUndefined()
  expect(presentDangerRedFlag("I want to end my life")?.kind).toBe("crisis")
  expect(presentDangerRedFlag("someone is in my house right now")?.kind).toBe("security")
  expect(presentDangerRedFlag("he has a knife and is outside my door")?.kind).toBe("security")
  expect(presentDangerRedFlag("I'm being followed and I'm scared")?.kind).toBe("security")
})

it("on a page in another language the alert speaks it, with the number as the link", async () => {
  const before = document.documentElement.lang
  document.documentElement.lang = "fr"
  try {
    const el = await mount(<Booking onBook={() => {}} country="FR" />)
    await typeInto(el.querySelector("#note"), RED_FLAG_TEXT)
    const [alert] = redFlagAlerts(el)
    expect(alert!.textContent).toContain("Cela ressemble à une urgence")
    expect(alert!.textContent).toContain("112")
    expect(alert!.textContent).not.toContain("This form has not been sent")
    expect(alert!.querySelector("a")?.getAttribute("href")).toBe("tel:112")
    expect(redFlagAlertText(redFlagOf(RED_FLAG_TEXT)!, {}, "de").text).toContain("Rufen Sie jetzt 112 an")
  } finally {
    document.documentElement.lang = before
  }
})

it("SiteForm shows the alert while a field describes an emergency, and sends nothing", async () => {
  const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }))
  vi.stubGlobal("fetch", fetchMock)
  const el = await mount(
    <SiteForm name="contact">
      <label>
        Name <input name="name" defaultValue="Ann" />
      </label>
      <label>
        Message <textarea name="message" />
      </label>
      <button type="submit">Send</button>
    </SiteForm>,
  )
  // A crisis counts on every site, a pet groomer's (formNotesAbout: "animals") included.
  await typeInto(el.querySelector("textarea"), "I want to end my life")
  expect(redFlagAlerts(el)).toHaveLength(1)
  await submitForm(el.querySelector("form"))
  expect(fetchMock).not.toHaveBeenCalled()
  expect(el.querySelector("form")?.getAttribute("data-site-form-state")).toBe("idle")
  expect(redFlagAlerts(el)).toHaveLength(1)
})

it("SiteForm sends an ordinary message", async () => {
  const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }))
  vi.stubGlobal("fetch", fetchMock)
  const el = await mount(
    <SiteForm name="contact">
      <label>
        Message <textarea name="message" />
      </label>
      <button type="submit">Send</button>
    </SiteForm>,
  )
  await typeInto(el.querySelector("textarea"), "can I bring my dog")
  expect(redFlagAlerts(el)).toHaveLength(0)
  await submitForm(el.querySelector("form"))
  expect(redFlagAlerts(el)).toHaveLength(0)
  expect(el.querySelector("form")?.getAttribute("data-site-form-state")).not.toBe("idle")
})
