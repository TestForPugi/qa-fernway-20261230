/// <reference types="vite/client" />
// Pugi: several languages on one site. Each language has its own address: the first (default) at "/",
// every other at "/<lang>/" (e.g. "/pt/"), so search engines index each one. Write the words in
// `src/i18n.ts` (see AGENTS.md "Several languages"); this file only reads them.

export type Messages<L extends string> = Record<L, Record<string, string>>

const BASE: string = import.meta.env.BASE_URL || "/"
// A relative base ("./") has no fixed address: Pugi cannot build "/<lang>/" pages for it (the copy one
// folder down would load its assets from the wrong place), so the language rides in "?lang=<lang>" instead.
const RELATIVE = !BASE.startsWith("/")
const root = RELATIVE ? "/" : BASE.endsWith("/") ? BASE : `${BASE}/`

/** The language of this address: its first path segment (or `?lang=` under a relative base) when it is one of `languages`, else the default. */
export function currentLang<L extends string>(
  languages: readonly L[],
  pathname = typeof window !== "undefined" ? window.location.pathname : "/",
  search = typeof window !== "undefined" ? window.location.search : "",
): L {
  const first = RELATIVE
    ? new URLSearchParams(search).get("lang")?.toLowerCase()
    : (pathname.startsWith(root) ? pathname.slice(root.length) : "").split("/")[0]?.toLowerCase()
  return (languages.find((l) => l.toLowerCase() === first) ?? languages[0]) as L
}

/** The address of a language's home: the default at the site's root, the others at "/<lang>/" (or "?lang=<lang>" under a relative base). */
export function langHref<L extends string>(lang: L, languages: readonly L[]): string {
  if (RELATIVE) return `?lang=${encodeURIComponent(lang)}`
  return lang === languages[0] ? root : `${root}${lang}/`
}

/**
 * The words for this address, and `<html lang>` set to match. `t("hero.title")` returns the
 * current language's string, falling back to the default language's (never a key on screen).
 */
export function translator<L extends string>(messages: Messages<L>, languages: readonly L[]) {
  const lang = currentLang(languages)
  if (typeof document !== "undefined") document.documentElement.lang = lang
  const t = (key: string): string => messages[lang]?.[key] || messages[languages[0]!]?.[key] || ""
  return { lang, t }
}

/** Every key the default language has that another language lacks or leaves empty: use it in a test. */
export function missingTranslations<L extends string>(messages: Messages<L>, languages: readonly L[]): string[] {
  const keys = Object.keys(messages[languages[0]!] ?? {})
  return languages.slice(1).flatMap((l) => keys.filter((k) => !messages[l]?.[k]?.trim()).map((k) => `${l}: ${k}`))
}
