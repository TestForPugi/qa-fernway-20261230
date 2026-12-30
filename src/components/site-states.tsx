// The site's own 404, error, empty and loading states (Pugi). Styled with the palette tokens, in the page's
// language (<html lang>). Keep this file; pass your own words through the props when the site needs them.
/// <reference types="vite/client" />
import { Component, type ErrorInfo, type ReactNode } from "react"

type Copy = { notFound: string; notFoundHint: string; home: string; error: string; errorHint: string; reload: string; empty: string; loading: string }

const COPY: Record<string, Copy> = {
  en: { notFound: "This page does not exist", notFoundHint: "The link may be old or mistyped.", home: "Go to the home page", error: "Something went wrong", errorHint: "Please reload the page. If it happens again, try a little later.", reload: "Reload the page", empty: "Nothing here yet", loading: "Loading…" },
  ru: { notFound: "Такой страницы нет", notFoundHint: "Возможно, ссылка устарела или в ней опечатка.", home: "На главную", error: "Что-то пошло не так", errorHint: "Обновите страницу. Если не поможет, попробуйте чуть позже.", reload: "Обновить страницу", empty: "Здесь пока пусто", loading: "Загрузка…" },
  uk: { notFound: "Такої сторінки немає", notFoundHint: "Можливо, посилання застаріло або в ньому помилка.", home: "На головну", error: "Щось пішло не так", errorHint: "Оновіть сторінку. Якщо не допоможе, спробуйте трохи згодом.", reload: "Оновити сторінку", empty: "Тут поки порожньо", loading: "Завантаження…" },
  de: { notFound: "Diese Seite gibt es nicht", notFoundHint: "Der Link ist vielleicht veraltet oder vertippt.", home: "Zur Startseite", error: "Etwas ist schiefgelaufen", errorHint: "Bitte laden Sie die Seite neu. Passiert es wieder, versuchen Sie es etwas später.", reload: "Seite neu laden", empty: "Hier ist noch nichts", loading: "Wird geladen…" },
  fr: { notFound: "Cette page n'existe pas", notFoundHint: "Le lien est peut-être ancien ou mal saisi.", home: "Retour à l'accueil", error: "Un problème est survenu", errorHint: "Rechargez la page. Si cela se reproduit, réessayez un peu plus tard.", reload: "Recharger la page", empty: "Rien ici pour l'instant", loading: "Chargement…" },
  es: { notFound: "Esta página no existe", notFoundHint: "Puede que el enlace sea antiguo o tenga un error.", home: "Ir al inicio", error: "Algo salió mal", errorHint: "Recarga la página. Si vuelve a pasar, inténtalo un poco más tarde.", reload: "Recargar la página", empty: "Aún no hay nada aquí", loading: "Cargando…" },
  pt: { notFound: "Esta página não existe", notFoundHint: "O link pode estar desatualizado ou com erro.", home: "Ir para o início", error: "Algo correu mal", errorHint: "Recarregue a página. Se voltar a acontecer, tente um pouco mais tarde.", reload: "Recarregar a página", empty: "Ainda não há nada aqui", loading: "A carregar…" },
  it: { notFound: "Questa pagina non esiste", notFoundHint: "Il link potrebbe essere vecchio o sbagliato.", home: "Vai alla home", error: "Qualcosa è andato storto", errorHint: "Ricarica la pagina. Se succede di nuovo, riprova tra poco.", reload: "Ricarica la pagina", empty: "Ancora niente qui", loading: "Caricamento…" },
  pl: { notFound: "Ta strona nie istnieje", notFoundHint: "Link może być nieaktualny lub zawierać błąd.", home: "Strona główna", error: "Coś poszło nie tak", errorHint: "Odśwież stronę. Jeśli to się powtórzy, spróbuj za chwilę.", reload: "Odśwież stronę", empty: "Na razie nic tu nie ma", loading: "Ładowanie…" },
  nl: { notFound: "Deze pagina bestaat niet", notFoundHint: "De link is misschien oud of verkeerd getypt.", home: "Naar de startpagina", error: "Er ging iets mis", errorHint: "Laad de pagina opnieuw. Gebeurt het weer, probeer het dan later.", reload: "Pagina opnieuw laden", empty: "Hier staat nog niets", loading: "Laden…" },
  tr: { notFound: "Bu sayfa yok", notFoundHint: "Bağlantı eski ya da hatalı olabilir.", home: "Ana sayfaya dön", error: "Bir şeyler ters gitti", errorHint: "Sayfayı yenileyin. Tekrar olursa biraz sonra deneyin.", reload: "Sayfayı yenile", empty: "Burada henüz bir şey yok", loading: "Yükleniyor…" },
}

/** The copy for the page's language: <html lang>, then English. */
export function siteCopy(lang = typeof document !== "undefined" ? document.documentElement.lang : "en"): Copy {
  const l = (lang || "en").toLowerCase()
  return COPY[l] ?? COPY[l.split("-")[0]!] ?? COPY.en!
}

const box = "mx-auto flex min-h-[60vh] w-full max-w-xl flex-col items-center justify-center gap-6 px-4 py-16 text-center"
const action = "inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-6 font-semibold text-primary-foreground"

/** The site's home address: Vite's base ("/" or "/portfolio/"). */
export const HOME: string = import.meta.env.BASE_URL || "/"

/** The branded 404: the site's own ground, type and accent, and a way home. */
export function NotFound({ title, hint, homeLabel, homeHref = HOME }: { title?: string; hint?: string; homeLabel?: string; homeHref?: string }) {
  const t = siteCopy()
  // The site's name, from its own title ("Ondas, coffee in Graça" or "Ondas | Menu"), as the way home at the top.
  const name = typeof document !== "undefined" ? document.title.split(/\s[|–—·-]\s|,\s/)[0]?.trim() : ""
  return (
    <main id="main" tabIndex={-1} className="min-h-screen bg-background text-foreground">
      {name ? (
        <header className="mx-auto flex w-full max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <a href={homeHref} className="inline-flex min-h-11 items-center font-display text-2xl font-bold">{name}</a>
        </header>
      ) : null}
      <section className={box}>
        <p aria-hidden className="font-display text-7xl font-bold text-primary">404</p>
        <h1 className="font-display text-3xl font-bold">{title ?? t.notFound}</h1>
        <p className="text-lg text-muted-foreground">{hint ?? t.notFoundHint}</p>
        <a href={homeHref} className={action}>{homeLabel ?? t.home}</a>
      </section>
    </main>
  )
}

/** A screen that failed: plain words, and one way out. */
export function ErrorState({ title, hint, actionLabel, onRetry }: { title?: string; hint?: string; actionLabel?: string; onRetry?: () => void }) {
  const t = siteCopy()
  return (
    <section role="alert" className={box}>
      <h2 className="font-display text-2xl font-bold">{title ?? t.error}</h2>
      <p className="text-muted-foreground">{hint ?? t.errorHint}</p>
      <button type="button" className={action} onClick={onRetry ?? (() => window.location.reload())}>{actionLabel ?? t.reload}</button>
    </section>
  )
}

/** A list or screen with nothing in it yet: what it will hold, and the next step when there is one. */
export function EmptyState({ title, hint, children }: { title?: string; hint?: string; children?: ReactNode }) {
  const t = siteCopy()
  return (
    <section className={box}>
      <h2 className="font-display text-2xl font-bold">{title ?? t.empty}</h2>
      {hint ? <p className="text-muted-foreground">{hint}</p> : null}
      {children}
    </section>
  )
}

/** Loading: a calm placeholder the size of what is coming, announced to screen readers. */
export function LoadingState({ label, rows = 3 }: { label?: string; rows?: number }) {
  const t = siteCopy()
  return (
    <div role="status" aria-live="polite" className="mx-auto flex w-full max-w-xl flex-col gap-3 px-4 py-8">
      <span className="sr-only">{label ?? t.loading}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden className="h-6 w-full animate-pulse rounded-md bg-muted" />
      ))}
    </div>
  )
}

/** Catches a render error anywhere below it and shows `ErrorState` instead of a blank page. */
export class SiteErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack)
  }
  render() {
    return this.state.failed ? (this.props.fallback ?? <ErrorState />) : this.props.children
  }
}

declare const __PUGI_PATH_ROUTER__: boolean | undefined
declare const __PUGI_LANGS__: string[] | undefined

/**
 * Whether this address is a page the site has. Set at build time by `vite-perf.ts`: a site with no
 * path router (one page, or `#/` routes) has only "/", so any other path is the 404; a site with a
 * path router answers its own unknown routes. The dev preview never shows it.
 */
export function isUnknownPath(pathname = typeof window !== "undefined" ? window.location.pathname : "/", base = HOME): boolean {
  if (typeof __PUGI_PATH_ROUTER__ === "undefined" || __PUGI_PATH_ROUTER__) return false
  // A relative base ("./") has no fixed home address: never guess a 404 there.
  if (!base.startsWith("/")) return false
  const root = base.endsWith("/") ? base : `${base}/`
  // Under a sub-path ("/portfolio/") the home is that path, with or without its slash.
  if (pathname === root.slice(0, -1)) return false
  if (!pathname.startsWith(root)) return true
  const rest = pathname.slice(root.length)
  // A language's own home ("/pt/", "/pt/index.html", "/pt") on a multilingual site.
  const langs = typeof __PUGI_LANGS__ === "undefined" ? [] : __PUGI_LANGS__
  const first = rest.split("/")[0]!.toLowerCase()
  if (langs.includes(first)) return !/^[^/]+\/?(?:index\.html)?$/.test(rest)
  return !/^(?:index\.html)?$/.test(rest)
}

/** The page, or the 404 for an address the site does not have, inside the error boundary. */
export function SiteStates({ children }: { children: ReactNode }) {
  return <SiteErrorBoundary>{isUnknownPath() ? <NotFound /> : children}</SiteErrorBoundary>
}
