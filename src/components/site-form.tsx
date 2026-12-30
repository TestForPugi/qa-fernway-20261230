import { useRef, useState, type FormEvent, type ReactNode } from "react"

import { HONEYPOT_NAME, configNotesAbout, formFields, formWords, submitSiteForm, type SiteFormResult } from "@/lib/site-form"
import { RedFlagAlert, fieldsRedFlag, type RedFlagHit } from "@/lib/red-flag-field"
import { cn } from "@/lib/utils"

/**
 * A contact or booking form that reaches the owner (src/lib/site-form.ts).
 * Write the fields inside it with your own design: every input, textarea and
 * select needs a `name` and a visible `<label>` (the owner reads the label).
 *
 *   <SiteForm name="contact" className="space-y-4">
 *     <label className="block">Name <input name="name" required autoComplete="name" /></label>
 *     <label className="block">Email <input name="email" type="email" required autoComplete="email" /></label>
 *     <label className="block">Message <textarea name="message" required rows={4} /></label>
 *     <Button type="submit">Send</Button>
 *   </SiteForm>
 *
 * After a send, the fields give way to the thank-you message in the page's
 * language (or `successMessage`); in Pugi's preview the message is stored for
 * the owner as a test request. Keep this file as it is: Pugi's check of the
 * preview recognises the form by this exact file and its two data-site-form
 * attributes.
 */
export function SiteForm({
  name = "contact",
  className,
  successMessage,
  successClassName,
  children,
}: {
  /** "contact", "booking", or another short a-z name: the owner sees it with the message. */
  name?: string
  className?: string
  successMessage?: ReactNode
  successClassName?: string
  children: ReactNode
}) {
  const startedAt = useRef(Date.now())
  const [state, setState] = useState<Exclude<SiteFormResult, "urgent"> | "idle" | "sending">("idle")
  // A message, note or detail that describes an emergency: the emergency number, and no send while it stands.
  const [flag, setFlag] = useState<RedFlagHit | undefined>(undefined)
  const words = formWords()
  const check = (fields: Record<string, string>) => fieldsRedFlag(fields, configNotesAbout())

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (state === "sending") return
    const form = event.currentTarget
    const fields = formFields(form)
    const hit = check(fields)
    setFlag(hit)
    if (hit) return
    if (!form.reportValidity()) return
    const honeypot = (form.elements.namedItem(HONEYPOT_NAME) as HTMLInputElement | null)?.value ?? ""
    setState("sending")
    const result = await submitSiteForm({ form: name, fields, honeypot, startedAt: startedAt.current })
    if (result === "urgent") {
      setFlag(check(fields) ?? { kind: "medical", id: "form" })
      setState("idle")
      return
    }
    setState(result)
    if (result === "sent") form.reset()
  }

  if (state === "sent") {
    // The same form element stays, so the page keeps its place and the thank-you is read out where the form was.
    return (
      <form className={className} onSubmit={(event) => event.preventDefault()} data-site-form={name} data-site-form-state={state}>
        <div role="status" aria-live="polite" className={cn("rounded-lg border border-border bg-background p-6 text-base", successClassName)}>
          {successMessage ?? words.sent}
        </div>
      </form>
    )
  }
  const note = state === "preview" ? words.preview : state === "invalid" ? words.invalid : state === "busy" ? words.busy : state === "failed" ? words.failed : state === "sending" ? words.sending : ""
  return (
    <form
      className={className}
      onSubmit={onSubmit}
      onInput={(event) => setFlag(check(formFields(event.currentTarget)))}
      noValidate={false}
      aria-busy={state === "sending"}
      data-site-form={name}
      data-site-form-state={state}
    >
      {/* A field people never see: bots fill it and their message is dropped. */}
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label>
          Website
          <input type="text" name={HONEYPOT_NAME} tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      {children}
      <RedFlagAlert hit={flag} />
      <p role="status" aria-live="polite" className={cn("text-sm", state === "failed" || state === "busy" || state === "invalid" ? "text-destructive" : "text-muted-foreground", !note && "sr-only")}>
        {note}
      </p>
    </form>
  )
}
