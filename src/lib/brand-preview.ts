/**
 * Brand preview for templates built before the brand slot (src/lib/brand.ts, `useBrand`).
 *
 * The logo flow shows 2-3 finished templates in the customer's new brand with no build: the live demo is opened
 * with `?brand=<base64url JSON>` (or `window.__PUGI_BRAND__`, or a `{ type: "pugi:brand", brand }` message from the
 * parent frame). Templates with the slot handle that in `useBrand`. The older ones keep their own palette names
 * (`--c-teal`, `--ember`, ...), so assemble.mjs writes `src/brand-map.json` from template.json `brandMap`: which
 * of the template's CSS variables carry the brand's primary / accent / ink / paper. This file then:
 *   - recolours: one stylesheet sets those variables with !important (beats the inline palette the App writes);
 *   - swaps fonts: --font-display / --font-body, and loads the brand's Google Fonts sheet;
 *   - renames: the template's business name becomes the brand's name in the page text and the title;
 *   - shows the logo: the header's wordmark is painted with the logo (its text kept, made transparent), so React's
 *     own DOM is never moved.
 * Nothing happens without an override. Remix writes the brand into site.config.ts for good.
 */
import { cleanOverride, loadTimeOverride, type BrandOverride } from "./brand"
import { fixBrandLabels } from "./brand-labels"
import { allowedOrigin, isTrustedBrandMessage } from "./brand-origin"

type Role = "primary" | "accent" | "ink" | "paper"

export interface BrandMap {
  /** The template's own business name, as the page writes it. */
  name: string
  /**
   * Per brand role, the template's variables: "--x" (hex), "--x:rgb" ("r g b" channels), "--x:hsl" (bare HSL),
   * "--x:dark" (the colour deepened, for a template's darker shade of the same hue).
   */
  vars: Partial<Record<Role, string[]>>
  /** The header's wordmark when it is not the full name ("Plume" for "Plume Hair & Nails"). */
  logoText?: string
}

const STYLE_ID = "pugi-brand-preview"

function channels(hex: string): [number, number, number] {
  let v = hex.replace("#", "")
  if (v.length <= 4) v = v.split("").map((c) => c + c).join("")
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)) as [number, number, number]
}

function hsl(hex: string): string {
  const [r, g, b] = channels(hex).map((c) => c / 255) as [number, number, number]
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    h = (max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60
  }
  return `${h.toFixed(1)} ${(s * 100).toFixed(1)}% ${(l * 100).toFixed(1)}%`
}

/** The stylesheet for one override (exported for the test). */
export function previewCss(map: BrandMap, o: BrandOverride): string {
  const rules: string[] = []
  for (const role of ["primary", "accent", "ink", "paper"] as Role[]) {
    const hex = o.palette?.[role]
    if (!hex) continue
    for (const spec of map.vars[role] ?? []) {
      const [name, kind] = spec.split(":") as [string, string | undefined]
      const value =
        kind === "rgb" ? channels(hex).join(" ") : kind === "hsl" ? hsl(hex) : kind === "dark" ? `color-mix(in oklab, ${hex} 72%, black)` : hex
      // :root for variables from brand.css / the html element; [style*=] for the inline palette on the App's root.
      rules.push(`:root,[style*="${name}:"],[style*="${name} :"]{${name}:${value} !important}`)
    }
  }
  if (o.fonts?.display) rules.push(`:root,[style*="--font-display"]{--font-display:"${o.fonts.display}",serif !important}`)
  if (o.fonts?.body) rules.push(`:root,[style*="--font-body"]{--font-body:"${o.fonts.body}",ui-sans-serif,system-ui,sans-serif !important}`)
  if (o.logo?.src) {
    const ratio = o.logo.width && o.logo.height ? o.logo.width / o.logo.height : 3
    // A badge (the name inside its own ground) is shown larger so the name reads.
    const em = o.logo.badge ? 2.8 : 1.6
    rules.push(
      `[data-pugi-logo]{color:transparent !important;-webkit-text-fill-color:transparent !important;background:url("${o.logo.src.replace(/"/g, "%22")}") left center/contain no-repeat !important;display:inline-block;min-width:${(ratio * em).toFixed(2)}em;min-height:${em}em}`,
      `[data-pugi-logo] *{visibility:hidden}`,
      `[data-pugi-brand-logo-active]>svg{display:none !important}`,
    )
  }
  return rules.join("\n")
}

function renameText(root: Node, from: string, to: string) {
  if (!from || from === to) return
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.nodeValue ?? ""
    // `to` may contain `from` ("Fernly" -> "Fernly & Co"): replace only text that does not already read `to`.
    if (t.includes(from) && !t.includes(to)) n.nodeValue = t.split(from).join(to)
  }
}

const letters = (t: string | null | undefined) => (t ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")

/**
 * The header's wordmark: the innermost element in the first header (or nav/aside for apps) whose text is the
 * name, letters only, so "Valente" over a small "Dental Studio" still counts as "Valente Dental Studio".
 */
function markLogo(names: string[]) {
  const explicit = [...document.querySelectorAll<HTMLElement>("[data-pugi-brand-logo]")]
  if (explicit.length) {
    for (const logo of explicit) {
      const name = logo.querySelector<HTMLElement>("[data-pugi-brand-name]")
      if (!name) continue
      name.setAttribute("data-pugi-logo", "")
      logo.setAttribute("data-pugi-brand-logo-active", "")
    }
    return
  }
  if (document.querySelector("[data-pugi-logo]")) return
  const want = new Set(names.map(letters).filter(Boolean))
  for (const box of [...document.querySelectorAll<HTMLElement>("header, aside, nav"), document.body]) {
    const hits = [...box.querySelectorAll<HTMLElement>("a, span, div, p, strong, b, h1, h2")].filter((el) =>
      want.has(letters(el.textContent)) && el.getClientRects().length > 0,
    )
    const inner = hits.find((el) => !hits.some((other) => other !== el && el.contains(other)))
    if (inner) {
      inner.setAttribute("data-pugi-logo", "")
      return
    }
  }
}

/** Templates can mark their logo name explicitly where a wordmark is split across styled elements. */
function renameMarkedBrandNames(name: string) {
  const [first, ...rest] = name.trim().split(/\s+/)
  for (const mark of document.querySelectorAll<HTMLElement>("[data-pugi-brand-name]")) {
    const firstPart = mark.querySelector<HTMLElement>("[data-pugi-brand-first]")
    const restPart = mark.querySelector<HTMLElement>("[data-pugi-brand-rest]")
    if (!firstPart || !restPart) continue
    if (firstPart.textContent !== (first ?? "")) firstPart.textContent = first ?? ""
    const restName = rest.join(" ")
    if (restPart.textContent !== restName) restPart.textContent = restName
    if (restPart.hidden !== !restName) restPart.hidden = !restName
  }
  for (const logo of document.querySelectorAll<HTMLElement>("[data-pugi-brand-logo]")) {
    logo.setAttribute("aria-label", `${name}, home`)
  }
}

export { allowedOrigin, isTrustedBrandMessage }

/** The page is still there: false once a test file's jsdom is torn down (no `document`, or no body). */
const pageAlive = () => typeof document !== "undefined" && document !== null && Boolean(document.body)

/** Every live preview's stop: the observer and the message listener. */
const stops = new Set<() => void>()

/**
 * Stops every brand preview on the page: disconnects its observer and removes its message listener. A page never
 * needs it (the preview lives as long as the page); the test setup calls it after each test, so no observer
 * outlives its test file and runs once jsdom is gone.
 */
export function stopBrandPreview(): void {
  for (const stop of [...stops]) stop()
}

export function wireBrandPreview(map: BrandMap): () => void {
  if (typeof window === "undefined") return () => {}
  let current: BrandOverride | null = null
  let observer: MutationObserver | null = null
  let onMessage: ((e: MessageEvent) => void) | null = null
  let stopped = false
  let shownName = map.name

  const stop = () => {
    stopped = true
    observer?.disconnect()
    observer = null
    if (onMessage) window.removeEventListener("message", onMessage)
    onMessage = null
    stops.delete(stop)
  }
  stops.add(stop)

  const apply = (o: BrandOverride) => {
    if (stopped || !pageAlive()) return
    current = { ...current, ...o, palette: { ...current?.palette, ...o.palette }, fonts: { ...current?.fonts, ...o.fonts } }
    let style = document.getElementById(STYLE_ID)
    if (!style) {
      style = document.createElement("style")
      style.id = STYLE_ID
      document.head.appendChild(style)
    }
    style.textContent = previewCss(map, current)
    if (current.fonts?.href && !document.querySelector(`link[data-brand-fonts="${current.fonts.href}"]`)) {
      const l = document.createElement("link")
      l.rel = "stylesheet"
      l.href = current.fonts.href
      l.dataset.brandFonts = current.fonts.href
      document.head.appendChild(l)
    }
    const name = current.name ?? map.name
    const sweep = () => {
      if (stopped || !pageAlive()) return
      const hasMarkedNames = document.querySelector("[data-pugi-brand-name]")
      if (hasMarkedNames && current?.name) renameMarkedBrandNames(name)
      else {
        renameText(document.body, shownName, name)
        if (shownName !== map.name) renameText(document.body, map.name, name)
      }
      if (current?.logo?.src) markLogo([name, map.name, map.logoText ?? ""])
      if (current?.palette?.primary) fixBrandLabels()
    }
    if (document.title.includes(shownName)) document.title = document.title.split(shownName).join(name)
    shownName = name
    sweep()
    if (!observer) {
      // React renders after this runs and again on every state change: rename what it writes.
      observer = new MutationObserver(() => {
        observer?.disconnect()
        // A callback queued before the page went away (a test file's jsdom torn down) must not touch it.
        if (stopped || !pageAlive()) return
        sweep()
        observer?.observe(document.body, { childList: true, subtree: true, characterData: true })
      })
      observer.observe(document.body, { childList: true, subtree: true, characterData: true })
    }
  }

  const first = loadTimeOverride()
  if (first) apply(first)
  if (window.parent !== window) {
    onMessage = (e: MessageEvent) => {
      if (!isTrustedBrandMessage(e)) return
      const d = e.data as { type?: string; brand?: unknown } | null
      if (!d) return
      if (d.type === "pugi:brand-ping") {
        window.parent.postMessage({ type: "pugi:brand-ready" }, e.origin)
        return
      }
      if (d.type !== "pugi:brand") return
      const o = cleanOverride(d.brand)
      if (o) apply(o)
    }
    window.addEventListener("message", onMessage)
    window.parent.postMessage({ type: "pugi:brand-ready" }, "*")
  }
  return stop
}
