// Pugi: the language switcher. Each language is a real link to its own address (no script needed),
// named in its own language ("Português", "Deutsch"), marked for screen readers and search engines.
import { currentLang, langHref } from "@/lib/i18n"
import { cn } from "@/lib/utils"

function nativeName(lang: string): string {
  try {
    // Intl.DisplayNames is ES2021; the starter's TypeScript lib is ES2020, so it is reached without its type.
    const Names = (Intl as unknown as { DisplayNames?: new (l: string[], o: { type: string }) => { of(code: string): string | undefined } }).DisplayNames
    const name = (Names ? new Names([lang], { type: "language" }).of(lang) : undefined) ?? lang
    return name.charAt(0).toLocaleUpperCase(lang) + name.slice(1)
  } catch {
    return lang.toUpperCase()
  }
}

export function LanguageSwitcher<L extends string>({ languages, label, className }: { languages: readonly L[]; label?: string; className?: string }) {
  const current = currentLang(languages)
  return (
    <nav aria-label={label ?? "Language"} className={cn("flex items-center gap-1", className)}>
      {languages.map((lang) => (
        <a
          key={lang}
          href={langHref(lang, languages)}
          hrefLang={lang}
          lang={lang}
          aria-current={lang === current ? "true" : undefined}
          className={cn(
            "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md px-2 text-sm font-semibold uppercase",
            lang === current ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          <span aria-hidden>{lang}</span>
          <span className="sr-only">{nativeName(lang)}</span>
        </a>
      ))}
    </nav>
  )
}
