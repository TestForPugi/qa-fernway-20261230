/// <reference types="vite/client" />
// Where the site is, for the emergency number a red-flag alert gives (lib/red-flag-field.tsx, lib/site-form.ts):
// the site's own facts when it has them (src/facts.ts, default export: country, currency, phone), else the page
// language only. Read only when an alert or a refusal is drawn, never while modules load.
import type { EmergencyHints } from "../components/ask/red-flags"

export type FactsModule = { default?: EmergencyHints; facts?: EmergencyHints }

const FACTS = import.meta.glob("/src/facts.ts", { eager: true }) as Record<string, FactsModule>

/** What an alert reads to find the emergency number: the site's facts, else the page language only. */
export function siteHints(mods: Record<string, FactsModule> = FACTS): EmergencyHints {
  const mod = Object.values(mods)[0]
  const facts = mod?.default ?? mod?.facts
  if (facts && typeof facts === "object") return facts
  return { lang: typeof document !== "undefined" ? document.documentElement.lang || undefined : undefined }
}
