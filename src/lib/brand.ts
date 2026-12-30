/**
 * The brand slot: the one place a niche site takes its logo, name, colours and fonts from.
 *
 * A template declares its own brand in site.config.ts (`brand`) and styles everything with the CSS
 * variables this file writes on <html>:
 *   --brand-primary, --brand-accent, --brand-ink, --brand-paper (+ any extra palette keys as --brand-<key>)
 *   --font-display, --font-body
 *
 * Pugi's logo preview («your site is already made with this logo») drops a customer's brand in without
 * a rebuild, in one of two ways:
 *   1. `window.__PUGI_BRAND__ = { name, logo: { src }, palette: { primary, accent }, fonts }` set before the app loads;
 *   2. a message from the parent frame: `postMessage({ type: "pugi:brand", brand: {...} }, "*")`;
 *   3. `?brand=<base64url of the same JSON>` on the page URL (a plain link or an iframe src, no script needed).
 * Overrides are checked (colours must be hex, logo src https: or data:image/, font names plain) and merged
 * over the template's own brand. Remix writes the customer's brand into site.config.ts for good.
 *
 * The full design system (colour roles with on-colours and hover shades, scales, motion) is built on this slot:
 * src/design/system.ts, src/design/tokens.css, DESIGN-CONTRACT.md. A partial override derives the roles it leaves
 * out, contrast-safe; `system` (radius, space, type, elevation, motion) changes the template's scales only when set.
 * Other formats (logo maker handoff, Open Design tokens, DESIGN.md front matter): src/design/adapter.ts.
 */
import { fixBrandLabels } from "./brand-labels"
import { isTrustedBrandMessage } from "./brand-origin"
import { useEffect, useLayoutEffect, useMemo, useState } from "react"
import "@/design/tokens.css"
import { isHex, normHex } from "@/design/color"
import { cleanSystem, deriveSystem, mergeSystem, shadcnVars, systemVars, MOTION_PRESETS, type SystemOptions } from "@/design/system"

export interface BrandLogo {
  /** https: URL or data:image/ URI. Empty = the name is drawn as a wordmark in the display font. */
  src: string
  alt?: string
  /** Natural size, used for the aspect ratio (no layout shift). */
  width?: number
  height?: number
  /** A mark with no name in it (a symbol). The slot then sets the name beside it in the display font. Unset: a
   *  square-ish logo (width/height ≤ 1.25) counts as a mark. */
  markOnly?: boolean
  /** A badge: its own enclosed ground with the name inside (a seal, an emblem). Shown in its own colours, larger than a
   *  mark, with no name beside it (CEO 09.12, «Kukushka»: a black disc with a gold crown). */
  badge?: boolean
}

/** A logo that carries no name: the slot shows it with the name set beside it. */
export function isMarkOnly(logo: BrandLogo | null | undefined): boolean {
  if (!logo?.src) return false
  if (logo.badge) return false
  if (typeof logo.markOnly === "boolean") return logo.markOnly
  return !!(logo.width && logo.height && logo.width / logo.height <= 1.25)
}

export interface BrandFonts {
  /** CSS family names, e.g. "Fraunces". The template's fallbacks are appended. */
  display?: string
  body?: string
  /** Monospace family (numbers, code), when the design system names one. */
  mono?: string
  /** A Google Fonts css2 href that loads them. */
  href?: string
}

export interface BrandPalette {
  primary: string
  accent: string
  ink: string
  paper: string
  [key: string]: string
}

export interface Brand {
  name: string
  logo?: BrandLogo | null
  palette: BrandPalette
  fonts?: BrandFonts
  /** Scales and motion (src/design/system.ts). Missing = the template's own. */
  system?: SystemOptions
}

export type BrandOverride = Partial<Omit<Brand, "palette">> & { palette?: Partial<BrandPalette> }

declare global {
  interface Window {
    __PUGI_BRAND__?: unknown
  }
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const FONT = /^[A-Za-z0-9 \-]{1,60}$/
const FONT_HREF = /^https:\/\/fonts\.googleapis\.com\/css2\?/

function safeSrc(src: unknown): src is string {
  return typeof src === "string" && (/^https:\/\//.test(src) || /^data:image\/(png|jpe?g|webp|svg\+xml|gif);/.test(src) || /^\/[^/]/.test(src))
}

/** Keeps only the parts of an untrusted override that are safe to put in the page. */
export function cleanOverride(raw: unknown): BrandOverride | null {
  if (!raw || typeof raw !== "object") return null
  const r = raw as Record<string, unknown>
  const out: BrandOverride = {}
  if (typeof r.name === "string" && r.name.trim()) out.name = r.name.trim().slice(0, 60)
  if (r.logo === null) out.logo = null
  else if (r.logo && typeof r.logo === "object") {
    const l = r.logo as Record<string, unknown>
    if (safeSrc(l.src)) {
      out.logo = { src: l.src }
      if (typeof l.alt === "string") out.logo.alt = l.alt.slice(0, 120)
      if (typeof l.width === "number" && l.width > 0) out.logo.width = l.width
      if (typeof l.height === "number" && l.height > 0) out.logo.height = l.height
      if (typeof l.markOnly === "boolean") out.logo.markOnly = l.markOnly
      if (l.badge === true) out.logo.badge = true
    }
  }
  if (r.palette && typeof r.palette === "object") {
    const p: Partial<BrandPalette> = {}
    for (const [k, v] of Object.entries(r.palette as Record<string, unknown>).slice(0, 48)) {
      if (/^[a-z][a-zA-Z0-9]{0,23}$/.test(k) && typeof v === "string" && HEX.test(v)) p[k] = v
    }
    if (Object.keys(p).length) out.palette = p
  }
  if (r.fonts && typeof r.fonts === "object") {
    const f = r.fonts as Record<string, unknown>
    const fonts: BrandFonts = {}
    if (typeof f.display === "string" && FONT.test(f.display)) fonts.display = f.display
    if (typeof f.body === "string" && FONT.test(f.body)) fonts.body = f.body
    if (typeof f.mono === "string" && FONT.test(f.mono)) fonts.mono = f.mono
    if (typeof f.href === "string" && FONT_HREF.test(f.href)) fonts.href = f.href
    if (Object.keys(fonts).length) out.fonts = fonts
  }
  const system = cleanSystem(r.system)
  if (system) out.system = system
  return Object.keys(out).length ? out : null
}

export function mergeBrand(base: Brand, o: BrandOverride | null): Brand {
  if (!o) return base
  return {
    name: o.name ?? base.name,
    logo: o.logo === undefined ? base.logo : o.logo,
    palette: { ...base.palette, ...(o.palette as Partial<BrandPalette>) } as BrandPalette,
    fonts: { ...base.fonts, ...o.fonts },
    ...(base.system || o.system ? { system: mergeSystem(base.system, o.system) } : {}),
  }
}

/** The `?brand=` override from a URL (base64url JSON), cleaned; null when absent or unreadable. */
export function brandFromUrl(search: string): BrandOverride | null {
  const raw = new URLSearchParams(search).get("brand")
  if (!raw || raw.length > 60_000) return null
  try {
    const b64 = raw.replace(/-/g, "+").replace(/_/g, "/")
    const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4))
    const json = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
    return cleanOverride(JSON.parse(json))
  } catch {
    return null
  }
}

/** Every load-time override (the window global, then `?brand=` over it). */
export function loadTimeOverride(): BrandOverride | null {
  if (typeof window === "undefined") return null
  const g = cleanOverride(window.__PUGI_BRAND__)
  const u = brandFromUrl(window.location.search)
  if (!g) return u
  if (!u) return g
  return stackOverrides(g, u)
}

const kebab = (k: string) => k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

/** The CSS variables a brand sets. Fallback stacks keep the template's own look when a font is missing. */
export function brandVars(b: Brand, fallbacks: { display: string; body: string }): Record<string, string> {
  const vars: Record<string, string> = {}
  for (const [k, v] of Object.entries(b.palette)) vars[`--brand-${kebab(k)}`] = v
  if (b.fonts?.display) vars["--font-display"] = `"${b.fonts.display}", ${fallbacks.display}`
  if (b.fonts?.body) vars["--font-body"] = `"${b.fonts.body}", ${fallbacks.body}`
  if (b.fonts?.mono) vars["--font-mono"] = `"${b.fonts.mono}", ui-monospace, SFMono-Regular, Menlo, monospace`
  return vars
}

/**
 * The brand with an override applied the design-system way: the merge, then every role the override set or whose
 * sources it changed (contrast-safe), the template's own palette keys brought in line (so code reading
 * `brand.palette` agrees with the CSS), and the CSS variables to write: `brandVars`, the derived roles, the
 * starter's shadcn tokens, and the scales the override's `system` sets. With no override: the template's own
 * brand and exactly the variables `brandVars` always wrote (tokens.css fills the other names in CSS).
 */
export function designBrand(
  base: Brand,
  o: BrandOverride | null,
  fallbacks: { display: string; body: string },
  edited?: { keys: string[]; from: Record<string, string> },
): { brand: Brand; vars: Record<string, string> } {
  const merged = mergeBrand(base, o)
  const changed = new Set([...Object.keys(o?.palette ?? {}), ...(edited?.keys ?? [])])
  let brand = merged
  const derivedVars: Record<string, string> = {}
  if (changed.size) {
    const { palette, computed } = deriveSystem(merged.palette, changed, { ...base.palette, ...edited?.from })
    const next = { ...merged.palette }
    for (const k of computed) {
      if (k in next) next[k] = palette[k]!
      derivedVars[`--brand-${kebab(k)}`] = palette[k]!
    }
    brand = { ...merged, palette: next as BrandPalette }
    Object.assign(derivedVars, shadcnVars(palette))
  }
  const vars = { ...brandVars(brand, fallbacks), ...derivedVars }
  if (o?.system && brand.system) {
    const personality = typeof document !== "undefined" ? document.documentElement.dataset.motionWas ?? document.documentElement.dataset.motion : undefined
    const p = brand.system.motion?.personality ?? (personality === "calm" || personality === "bold" ? personality : "lively")
    Object.assign(vars, systemVars(brand.system, p as keyof typeof MOTION_PRESETS))
  }
  return { brand, vars }
}

/** Two overrides as one (the later wins key by key). */
export function stackOverrides(a: BrandOverride | null, b: BrandOverride | null): BrandOverride | null {
  if (!a) return b
  if (!b) return a
  return { ...a, ...b, palette: { ...a.palette, ...b.palette }, fonts: { ...a.fonts, ...b.fonts }, ...(a.system || b.system ? { system: mergeSystem(a.system, b.system) } : {}) }
}

function applyVars(vars: Record<string, string>) {
  const s = document.documentElement.style
  for (const [k, v] of Object.entries(vars)) s.setProperty(k, v)
}

function loadFonts(href?: string) {
  if (!href) return
  if ([...document.querySelectorAll<HTMLLinkElement>("link[data-brand-fonts]")].some((l) => l.dataset.brandFonts === href)) return
  const l = document.createElement("link")
  l.rel = "stylesheet"
  l.href = href
  l.dataset.brandFonts = href
  document.head.appendChild(l)
}

/**
 * The live brand: the template's own, merged with any preview override. Writes the CSS variables on <html>.
 * Call once in App with the brand from site.config and the template's font fallback stacks.
 */
export function useBrand(base: Brand, fallbacks: { display: string; body: string }): Brand {
  // Every override so far, stacked (load time first, then each message): the brand is always derived from the
  // template's own, so a second override never compounds the first one's derived colours.
  const [override, setOverride] = useState<BrandOverride | null>(() => loadTimeOverride())
  // Colours edited in site.config.ts but not in brand.css (a Remix folds the customer's brand into the config):
  // read once, before the slot writes anything inline, so their on-colours and text forms are derived too.
  const [edited] = useState(() => editedInConfig(base.palette))
  const { brand, vars } = useMemo(() => designBrand(base, override, fallbacks, edited), [override]) // eslint-disable-line react-hooks/exhaustive-deps
  // Layout effect: the variables are on <html> before the first paint (no flash of the template's colours).
  useIsoLayoutEffect(() => {
    applyVars(vars)
    const m = override?.system?.motion?.personality
    if (m) {
      const root = document.documentElement
      if (root.dataset.motion === "off") root.dataset.motionWas = m
      else root.dataset.motion = m
    }
  }, [vars])
  useEffect(() => {
    // The template's own fonts are already in index.html; load a sheet only for a customer's different fonts.
    if (brand.fonts?.href !== base.fonts?.href) loadFonts(brand.fonts?.href)
    if (brand.name && brand.name !== base.name) document.title = document.title.split(base.name).join(brand.name)
    applyLogoState(brand, base)
    // A customer's primary on a button the template coloured for its own palette: its label must still read (4.5 : 1).
    if (brand.palette?.primary && brand.palette.primary !== base.palette?.primary) requestAnimationFrame(() => fixBrandLabels())
  }, [brand]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (window.parent === window) return
    const on = (e: MessageEvent) => {
      if (!isTrustedBrandMessage(e)) return
      const d = e.data as { type?: string; brand?: unknown } | null
      if (!d) return
      if (d.type === "pugi:brand-ping") {
        window.parent.postMessage({ type: "pugi:brand-ready" }, e.origin)
        return
      }
      if (d.type !== "pugi:brand") return
      const o = cleanOverride(d.brand)
      if (o) setOverride((cur) => stackOverrides(cur, o))
    }
    window.addEventListener("message", on)
    window.parent.postMessage({ type: "pugi:brand-ready" }, "*")
    return () => window.removeEventListener("message", on)
  }, [])
  return brand
}

/**
 * With a customer's logo: <html data-brand-logo> (globals.css then hides every `[data-own-mark]`, the template's
 * own symbol/badge/monogram, so no tile sits next to the logo) and the favicon becomes the logo.
 */
export function applyLogoState(brand: Pick<Brand, "logo">, base: Pick<Brand, "logo">) {
  if (typeof document === "undefined") return
  const root = document.documentElement
  const src = brand.logo?.src
  if (src) root.dataset.brandLogo = isMarkOnly(brand.logo) ? "mark" : "full"
  else delete root.dataset.brandLogo
  if (!src || src === base.logo?.src) return
  let icon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]')
  if (!icon) {
    icon = document.createElement("link")
    icon.rel = "icon"
    document.head.appendChild(icon)
  }
  icon.removeAttribute("type")
  icon.href = src
}

/**
 * The logo half of the slot, for a template that styles itself without `useBrand` (no palette): the customer's
 * logo and name from a preview override (load time, `?brand=`, `pugi:brand` messages), null logo when there is none.
 * It also marks <html data-brand-logo> and swaps the favicon (applyLogoState). Render
 * `logo ? <BrandMark brand={{ name, logo }} /> : <the template's own wordmark>` and tag the own symbol data-own-mark.
 */
export function useBrandLogo(name: string): { name: string; logo: BrandLogo | null } {
  const [override, setOverride] = useState<BrandOverride | null>(() => loadTimeOverride())
  const out = useMemo(() => ({ name: override?.name ?? name, logo: override?.logo?.src ? override.logo : null }), [override, name])
  useEffect(() => {
    applyLogoState({ logo: out.logo }, { logo: null })
  }, [out]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (window.parent === window) return
    const on = (e: MessageEvent) => {
      if (!isTrustedBrandMessage(e)) return
      const d = e.data as { type?: string; brand?: unknown } | null
      if (!d) return
      if (d.type === "pugi:brand-ping") {
        window.parent.postMessage({ type: "pugi:brand-ready" }, e.origin)
        return
      }
      if (d.type !== "pugi:brand") return
      const o = cleanOverride(d.brand)
      if (o) setOverride((cur) => stackOverrides(cur, o))
    }
    window.addEventListener("message", on)
    window.parent.postMessage({ type: "pugi:brand-ready" }, "*")
    return () => window.removeEventListener("message", on)
  }, [])
  return out
}

/**
 * Boot-time logo state for every template, slot or not (main.tsx): a load-time or messaged customer logo marks
 * <html data-brand-logo>, so the template's own symbol (`data-own-mark`) is hidden even in a template that does not
 * render the logo itself. No handshake: templates with the slot (useBrand/useBrandLogo) post «brand-ready».
 */
export function bootLogoState() {
  if (typeof window === "undefined") return
  let logo = loadTimeOverride()?.logo ?? null
  applyLogoState({ logo }, { logo: null })
  if (window.parent === window) return
  window.addEventListener("message", (e: MessageEvent) => {
    if (!isTrustedBrandMessage(e)) return
    const d = e.data as { type?: string; brand?: unknown } | null
    if (!d || d.type !== "pugi:brand") return
    const o = cleanOverride(d.brand)
    if (o && o.logo !== undefined) {
      logo = o.logo
      applyLogoState({ logo }, { logo: null })
    }
  })
}

const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect

/**
 * Palette keys whose site.config value differs from the stylesheet's own `:root --brand-<key>` (the template's
 * defaults), and the stylesheet's values. Empty for a template as shipped (its test keeps the two equal).
 */
export function editedInConfig(palette: BrandPalette): { keys: string[]; from: Record<string, string> } {
  const keys: string[] = []
  const from: Record<string, string> = {}
  if (typeof document === "undefined" || typeof getComputedStyle === "undefined") return { keys, from }
  const root = document.documentElement
  if (root.style.getPropertyValue("--brand-primary")) return { keys, from } // already written inline: no CSS baseline
  const css = getComputedStyle(root)
  for (const [k, v] of Object.entries(palette)) {
    const c = css.getPropertyValue(`--brand-${kebab(k)}`).trim()
    if (!isHex(c) || !isHex(v)) continue
    from[k] = c
    if (normHex(c) !== normHex(v)) keys.push(k)
  }
  return keys.length ? { keys, from } : { keys: [], from: {} }
}
