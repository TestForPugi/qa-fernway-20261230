// Red flags in a form's free text, as pure functions: the same list as the «Ask us» widget
// (components/ask/red-flags.ts). No React and no Vite-only code, so a kit that facts.ts imports (bundled for the SEO
// files at build time) can use it too. The alert and the hook are in red-flag-field.tsx.
import { HAZARD_KINDS, redFlag, type RedFlagHit } from "../components/ask/red-flags"

export type { RedFlagHit } from "../components/ask/red-flags"

/** The first red flag in any of these pieces of free text, or undefined. Each piece is checked on its own. */
export function redFlagOf(...texts: Array<string | undefined | null>): RedFlagHit | undefined {
  for (const t of texts) {
    const text = typeof t === "string" ? t.trim() : ""
    if (text.length < 3) continue
    const hit = redFlag(text)
    if (hit) return hit
  }
  return undefined
}

// An allergies field asks for the history of a reaction («nut allergy, carries an EpiPen», «penicillin: hives all
// over, my throat swells»): that is what the owner needs to know, not an emergency now. In such a field the words of
// a known allergic reaction are left out before the check; everything else (can't breathe, chest pain, a crisis)
// still counts.
const ALLERGY_HISTORY = /\b(anaphyla\w*|epi ?pens?|auto ?injectors?|allerg\w*|hives( all over)?|(throat|tongue|lips?|face|mouth|airway)s?( (is|are|gets?|got|goes|went))?( up)? (swell\w*|swollen|closes?|closing|closed|tight\w*)( up)?|swell\w* (of|in) (the |my |his |her |their )?(throat|tongue|lips?|face|mouth))\b/gi

/** The red flag in an allergies or medical-history note: as `redFlagOf`, minus the words of a known allergic reaction. */
export function allergyNoteRedFlag(text: string | undefined | null): RedFlagHit | undefined {
  return redFlagOf((text ?? "").replace(ALLERGY_HISTORY, " "))
}

const ALLERGY_KEY = /allerg|dietary|\bdiet\b/i

/**
 * The red flag in a note about an animal (a groomer's or a kennel's «anything we should know?»): only a crisis or a
 * danger to people (a fire, a gas leak, an intruder) counts. A dog's «collapsed trachea» or «had a seizure last
 * year» is what the groomer needs to know, and 999 is not the number for a pet. Crisis and danger rules come first
 * in the list, so they are never hidden behind a symptom.
 */
export function animalNoteRedFlag(text: string | undefined | null): RedFlagHit | undefined {
  const hit = redFlagOf(text)
  return hit && hit.kind !== "medical" && hit.kind !== "dental" ? hit : undefined
}

// Words that put a danger in the present: «right now», «I'm being followed», «he is in my house», «he has a knife».
const HAPPENING_NOW = /\b(right now|just now|at the moment|as we speak|currently|still (here|there|inside|outside)|happening|i'?m being|i am being|we'?re being|we are being|(is|are) (in|inside|outside) (my|our|the) (house|home|flat|apartment|room|bedroom|cabin|door)|(he|she|they|someone|somebody|a man|the man)( still)? (has|have|is holding|are holding|is pointing|is waving|is carrying) (a |an )?(knife|knives|gun|weapon|machete)|(is|are|keeps) (hurting|hitting|beating|abusing|threatening|choking|strangling|kicking) (me|us)|(is|are) on fire|(is|are) burning|(is|are) leaking)\b/i

/**
 * The red flag in an account of what happened, for a lawyer's or an insurer's «what has happened?»: a past event
 * described for a claim («I was assaulted last year», «the ceiling collapsed on us in March») is the matter itself
 * and must not block the intake. Only a crisis (self-harm, any tense) and a danger happening now («he is in my house
 * right now», «he has a knife») count. Crisis and danger rules come before the medical ones, so neither is hidden.
 */
export function presentDangerRedFlag(text: string | undefined | null): RedFlagHit | undefined {
  const hit = redFlagOf(text)
  if (!hit) return undefined
  if (hit.kind === "crisis") return hit
  return (HAZARD_KINDS as readonly string[]).includes(hit.kind) && HAPPENING_NOW.test(text ?? "") ? hit : undefined
}

/** Whose notes a site's forms carry: people (the default), or animals (a groomer, a kennel: site.config `formNotesAbout`). */
export type NotesAbout = "people" | "animals"

// Fields that are not the visitor's own words: who they are, how to reach them, when, how much. A name like «Tia»
// (a stroke word) or a street called «Fire Station Road» is no emergency.
const NOT_FREE_TEXT = /\b(e-?mail|phone|mobile|tel|telephone|post ?code|zip|address|street|date|dates|time|pickup|total|estimate|price|prices|amount|deposit|website|reference)\b|\bnames?\b/i
const CONTACT_VALUE = /^(\S+@\S+\.\S+|[+()\d][\d\s().+-]{5,})$/

/**
 * The red flag in a form's fields (`{ label: value }`, as `formFields` or a feature's `send` builds them), or
 * undefined. Every field is checked on its own, except the ones that only say who, where, when or how much; an
 * allergies field with `allergyNoteRedFlag`. On a site whose notes are about animals (`about: "animals"`, set per
 * template in site.config) every field is read with `animalNoteRedFlag`.
 */
export function fieldsRedFlag(fields: Record<string, string | undefined>, about: NotesAbout = "people"): RedFlagHit | undefined {
  for (const [key, value] of Object.entries(fields)) {
    if (typeof value !== "string" || NOT_FREE_TEXT.test(key) || CONTACT_VALUE.test(value.trim())) continue
    const hit = about === "animals" ? animalNoteRedFlag(value) : ALLERGY_KEY.test(key) ? allergyNoteRedFlag(value) : redFlagOf(value)
    if (hit) return hit
  }
  return undefined
}
