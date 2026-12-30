// Red flags in a form's free text: the same check as the «Ask us» widget (components/ask/red-flags.ts), for every
// field where a visitor writes in their own words (a booking note, «what's going on?», an enquiry, «anything
// else?»). Someone who types «crushing chest pain and I can't breathe» into a booking note must get the emergency
// number at once, never a slot or a «thanks, we'll be in touch».
//
//   const flag = useRedFlag(note)                        // checked on every change
//   <textarea value={note} onChange={...} />
//   <RedFlagAlert hit={flag} />                          // under the field: role="alert", the number, a tel: link
//   function submit() { if (flag) return ... }           // the submit (and any «Next») refuses while it stands
//
// `submitSiteForm` (lib/site-form.ts) runs the same check on everything it is handed and answers "urgent" instead
// of sending, so a form that forgot the field check still never sends it. <SiteForm> checks its fields by itself.
import { useMemo } from "react"

import { emergencyAnswer, emergencyLines, type EmergencyHints, type RedFlagHit } from "../components/ask/red-flags"
import { redFlagOf } from "./red-flag-text"
import { siteHints } from "./site-hints"
import { urgentWords } from "./site-form"

export { allergyNoteRedFlag, animalNoteRedFlag, fieldsRedFlag, presentDangerRedFlag, redFlagOf } from "./red-flag-text"
export type { RedFlagHit } from "./red-flag-text"
export { siteHints } from "./site-hints"

/** The page's language as the visitor sees it now (a language switcher sets `<html lang>`), else the site's. */
function pageLang(hints: EmergencyHints): string {
  const own = typeof document !== "undefined" ? document.documentElement.lang : ""
  return (own || hints.lang || "en").toLowerCase().split("-")[0] || "en"
}

/** The red flag in these values, recomputed as they change. Undefined while the text is ordinary. */
export function useRedFlag(...values: Array<string | undefined | null>): RedFlagHit | undefined {
  const key = values.map((v) => v ?? "").join("\u0000")
  return useMemo(() => redFlagOf(...key.split("\u0000")), [key])
}

/**
 * The alert's words, in the page's language: on an English page what to do first and whom to call (the crisis line
 * too, for self-harm) and that nothing was sent; on any other page the site form's own "this sounds like an
 * emergency, not sent, call 112 now" in that language (formWords().urgent), with the number as the link.
 */
export function redFlagAlertText(hit: RedFlagHit, hints: EmergencyHints = siteHints(), lang: string = pageLang(hints)): { text: string; action?: { label: string; href: string }; notSent: string } {
  if (lang !== "en") {
    const line = emergencyLines(hints).line
    return { text: urgentWords(lang, hints), action: line ? { label: line, href: `tel:${line.replace(/[^\d+]/g, "")}` } : undefined, notSent: "" }
  }
  const a = emergencyAnswer(hit, hints)
  return { text: a.text, action: a.action, notSent: "This form has not been sent, and nothing has been booked." }
}

/**
 * The alert under a field whose text describes an emergency or a crisis: read out at once (role="alert"), the
 * emergency number as a tel: link, nothing to book. Renders nothing while `hit` is undefined. Drawn in the
 * `--destructive` tokens, which no brand palette changes, so it reads the same on every template.
 */
export function RedFlagAlert({ hit, id, hints, className }: { hit: RedFlagHit | undefined; id?: string; hints?: EmergencyHints; className?: string }) {
  if (!hit) return null
  const a = redFlagAlertText(hit, hints)
  return (
    <div
      role="alert"
      id={id}
      data-red-flag={hit.kind}
      className={className}
      style={{
        marginTop: "0.5rem",
        padding: "0.75rem 1rem",
        borderRadius: "0.5rem",
        background: "hsl(var(--destructive))",
        color: "hsl(var(--destructive-foreground))",
        fontSize: "1rem",
        lineHeight: 1.5,
        fontWeight: 500,
        textAlign: "start",
      }}
    >
      <p style={{ margin: 0 }}>{a.text}</p>
      {a.action ? (
        <a
          href={a.action.href}
          style={{ display: "inline-flex", alignItems: "center", minHeight: "2.75rem", marginTop: "0.25rem", fontWeight: 700, color: "inherit", textDecoration: "underline", textUnderlineOffset: "3px" }}
        >
          {a.action.label}
        </a>
      ) : null}
      {a.notSent ? <p style={{ margin: "0.25rem 0 0" }}>{a.notSent}</p> : null}
    </div>
  )
}
