/**
 * The design-system contract on top of the brand slot (src/lib/brand.ts). DESIGN-CONTRACT.md is the reference.
 *
 * Colour roles (palette keys, camelCase; CSS `--brand-<kebab>`):
 *   primary, accent, ink (text), paper (ground), surface (tinted ground), raised (a card lifted off the page:
 *   lighter on light pages, a step toward ink on dark ones), muted (secondary text),
 *   border (hairlines), borderStrong (input outlines, 3:1), success, warn, error
 * and for each role R: `onR` (text/icons on an R fill, 4.5:1) and `rHover` (its hover/pressed shade);
 * for primary/accent/success/warn/error also `rText` (R as text on paper and surface, 4.5:1).
 *
 * The template's own palette is the default. An override (window.__PUGI_BRAND__, `?brand=`, postMessage, Remix)
 * may carry any subset; `deriveSystem` fills in what it leaves out and recomputes every role whose sources it
 * changed (new primary -> new onPrimary, primaryHover, primaryText), keeping text contrast-safe.
 *
 * Scales (radius, spacing, type, elevation, motion) are the template's personality and stay its own unless the
 * override's `system` sets them (`systemVars`).
 */
import { bestOn, contrast, ensureContrast, hslComponents, isDark, isHex, lightness, mix, normHex } from "./color"

export const BASE_ROLES = ["primary", "accent", "ink", "paper", "surface", "muted", "border", "borderStrong", "success", "warn", "error"] as const
export type BaseRole = (typeof BASE_ROLES)[number]
export const TEXT_ROLES = ["primary", "accent", "success", "warn", "error"] as const
const FILL_ROLES = new Set<string>(["primary", "accent", "success", "warn", "error"])

/** WCAG 2.2 AA: body text 4.5:1, large text and UI parts 3:1. Ink on paper gets AAA room (7:1) so tints of it still read. */
export const AA_TEXT = 4.5
export const AA_UI = 3
export const INK_ON_PAPER = 7

/** Status colours when neither the template nor the override has one. */
export const STATUS_DEFAULTS = { success: "#1a7f45", warn: "#b86e00", error: "#d0342c" } as const

/** Other names the same roles arrive under (logo maker, Open Design, the console, older templates). */
export const ROLE_ALIASES: Record<string, BaseRole> = {
  alert: "error",
  danger: "error",
  destructive: "error",
  warning: "warn",
  good: "success",
  line: "border",
}

export interface MotionOptions {
  /** The template's motion personality (<html data-motion>). */
  personality?: "calm" | "lively" | "bold"
  /** Duration multiplier, 0.5 (brisk) .. 2 (slow). */
  speed?: number
  easing?: "standard" | "snappy" | "gentle" | "linear"
  /** Effect intensity 0..1.5: travel, parallax, tilt and bounce of the fx kit. 0 = effects stand still. */
  fx?: number
}

/** Scales a design system may set. Every field optional: missing = the template's own. */
export interface SystemOptions {
  /** Base corner radius in px (0..40). The scale is xs .25x, sm .5x, md 1x, lg 1.5x, xl 2.5x, pill. */
  radius?: number
  /** Spacing unit in px (2..8): --space-n = n x unit. */
  space?: number
  /** Type: body size in px (14..20) and modular ratio (1.067..1.5). */
  type?: { base?: number; ratio?: number }
  /** Shadow style. */
  elevation?: "flat" | "soft" | "crisp" | "deep"
  motion?: MotionOptions
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
const num = (v: unknown, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : undefined)

/** Keeps only the safe, in-range parts of an untrusted `system` block. */
export function cleanSystem(raw: unknown): SystemOptions | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null
  const r = raw as Record<string, unknown>
  const out: SystemOptions = {}
  const radius = num(r.radius, 0, 40)
  if (radius !== undefined) out.radius = Math.round(radius * 2) / 2
  const space = num(r.space, 2, 8)
  if (space !== undefined) out.space = space
  if (r.type && typeof r.type === "object") {
    const t = r.type as Record<string, unknown>
    const type: NonNullable<SystemOptions["type"]> = {}
    const base = num(t.base, 14, 20)
    const ratio = num(t.ratio, 1.067, 1.5)
    if (base !== undefined) type.base = base
    if (ratio !== undefined) type.ratio = ratio
    if (Object.keys(type).length) out.type = type
  }
  if (r.elevation === "flat" || r.elevation === "soft" || r.elevation === "crisp" || r.elevation === "deep") out.elevation = r.elevation
  if (r.motion && typeof r.motion === "object") {
    const m = r.motion as Record<string, unknown>
    const motion: MotionOptions = {}
    if (m.personality === "calm" || m.personality === "lively" || m.personality === "bold") motion.personality = m.personality
    const speed = num(m.speed, 0.5, 2)
    if (speed !== undefined) motion.speed = speed
    if (m.easing === "standard" || m.easing === "snappy" || m.easing === "gentle" || m.easing === "linear") motion.easing = m.easing
    const fx = num(m.fx, 0, 1.5)
    if (fx !== undefined) motion.fx = fx
    if (Object.keys(motion).length) out.motion = motion
  }
  return Object.keys(out).length ? out : null
}

export function mergeSystem(a?: SystemOptions | null, b?: SystemOptions | null): SystemOptions | undefined {
  if (!a) return b ?? undefined
  if (!b) return a
  return { ...a, ...b, type: a.type || b.type ? { ...a.type, ...b.type } : undefined, motion: a.motion || b.motion ? { ...a.motion, ...b.motion } : undefined }
}

// ------------------------------------------------------------------------------------------------ colour roles

const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1)
export const onKey = (r: string) => `on${cap(r)}`
export const hoverKey = (r: string) => `${r}Hover`
export const textKey = (r: string) => `${r}Text`

/** Every derived key and the palette keys it is computed from. */
function dependencies(): Record<string, string[]> {
  const d: Record<string, string[]> = {
    paper: [],
    ink: ["paper"],
    surface: ["ink", "paper"],
    raised: ["ink", "paper"],
    border: ["ink", "paper"],
    borderStrong: ["ink", "paper", "surface"],
    muted: ["ink", "paper", "surface"],
    primary: [],
    accent: [],
    success: [],
    warn: [],
    error: [],
  }
  for (const r of BASE_ROLES) {
    d[onKey(r)] = [r, "ink", "paper"]
    d[hoverKey(r)] = [r, "ink", "paper"]
  }
  for (const r of TEXT_ROLES) d[textKey(r)] = [r, "paper", "surface", "ink"]
  return d
}
const DEPS = dependencies()
/** Every key the system can write, in the order they are computed. */
export const SYSTEM_KEYS = Object.keys(DEPS)

function hoverOf(c: string, on: string): string {
  // Darken a light fill, lighten a dark one; flip if that costs the label its contrast.
  const towards = isDark(c) ? "#ffffff" : "#000000"
  const h = mix(towards, c, 0.12)
  return contrast(on, h) >= Math.min(AA_TEXT, contrast(on, c)) ? h : mix(towards === "#ffffff" ? "#000000" : "#ffffff", c, 0.12)
}

function computeRole(k: string, p: Record<string, string>): string {
  const ink = p.ink as string
  const paper = p.paper!
  const dark = isDark(paper)
  switch (k) {
    case "paper":
      return "#ffffff"
    case "ink":
      // Keep the old ink's hue when there is one (a new paper only), else a near-black/near-white of the paper's hue.
      return ensureContrast(ink ?? (dark ? mix("#ffffff", paper, 0.92) : mix("#000000", paper, 0.9)), paper, INK_ON_PAPER)
    case "surface":
      return mix(ink, paper, dark ? 0.07 : 0.035)
    case "raised":
      // A card lifted off the page: toward white on a light page, a small step toward ink on a dark one.
      return dark ? mix(ink, paper, 0.08) : mix("#ffffff", paper, 0.6)
    case "border":
      return mix(ink, paper, dark ? 0.18 : 0.14)
    case "borderStrong": {
      const worst = contrast(paper, ink) < contrast(p.surface!, ink) ? paper : p.surface!
      return ensureContrast(ensureContrast(mix(ink, paper, 0.42), worst, AA_UI), paper, AA_UI)
    }
    case "muted":
      return readable(mix(ink, paper, 0.68), grounds(p))
    case "accent":
      return p.primary!
    case "success":
    case "warn":
    case "error":
      return STATUS_DEFAULTS[k]
  }
  if (k.startsWith("on")) {
    const role = k[2]!.toLowerCase() + k.slice(3)
    const on = bestOn(p[role]!, [ink, paper, "#ffffff", "#111111", "#000000"], AA_TEXT)
    // A mid-tone fill (luminance ~0.13-0.22) cannot carry 4.5:1 text in any colour: move the fill itself the
    // smallest step away from its label (filled buttons, badges, avatars keep readable labels).
    if (FILL_ROLES.has(role) && contrast(on, p[role]!) < AA_TEXT) p[role] = ensureContrast(p[role]!, on, AA_TEXT)
    return on
  }
  if (k.endsWith("Hover")) {
    const role = k.slice(0, -5)
    return hoverOf(p[role]!, p[onKey(role)] ?? ink)
  }
  if (k.endsWith("Text")) {
    const role = k.slice(0, -4)
    // As text on the page, on cards, and on the role's own light tint (pills, selected rows).
    return readable(p[role]!, [...grounds(p), mix(p[role]!, paper, 0.14), mix(p[role]!, paper, 0.25)])
  }
  throw new Error(`unknown design key ${k}`)
}

/**
 * The grounds text sits on: paper, surface, a deeper tint (ink 10% into paper) and a primary tint (12%), which
 * stand for the bands, washes, selected rows and pills templates mix themselves.
 */
function grounds(p: Record<string, string>): string[] {
  return [p.paper!, p.surface ?? p.paper!, ...(p.raised ? [p.raised] : []), mix(p.ink!, p.paper!, 0.1), mix(p.primary!, p.paper!, 0.12)]
}

/** `c` nudged until it reads (4.5:1) on every ground; a few passes, since fixing one can cost another. */
function readable(c: string, on: string[]): string {
  let out = c
  for (let i = 0; i < 4 && on.some((g) => contrast(out, g) < AA_TEXT); i++) for (const g of on) out = ensureContrast(out, g, AA_TEXT)
  return out
}

/**
 * A template's own extra colours (a crust band, a wash) were picked for its paper. When an override flips the
 * page from dark to light or back, each is carried to the same place between the new paper and ink (keeping a
 * little of its own hue), so a dark band on a dark page stays a quiet band on a light one. Ink must still read on it.
 */
function remapExtra(x: string, old: { ink: string; paper: string }, p: Record<string, string>): string {
  const lp = lightness(old.paper)
  const li = lightness(old.ink)
  const t = Math.min(1, Math.max(0, li === lp ? 0 : (lightness(x) - lp) / (li - lp)))
  const neutral = mix(p.ink!, p.paper!, t)
  let out = mix(x, neutral, 0.12)
  if (t < 0.5) out = ensureContrast(out, p.ink!, INK_ON_PAPER) // a ground: ink (and tints of it) must read on it
  else out = ensureContrast(out, p.paper!, INK_ON_PAPER) // an inverse band: paper-coloured text sits on it
  return out
}

export interface Derived {
  /** The full palette: the input's keys (extras included) plus every system key. */
  palette: Record<string, string>
  /** System keys that were computed here (missing, or recomputed because a source changed). */
  computed: Set<string>
}

/**
 * The full palette. `palette` = the template's own merged with the override; `changed` = the keys the override
 * set (null = no override: keep every key the palette has and only fill the gaps).
 *
 * A key the palette has is kept unless one of its sources changed and the override did not set it too.
 * Ink is nudged to 7:1 on paper whenever ink or paper changed; every computed text role is checked against
 * paper and surface (4.5:1), borderStrong against both (3:1). `from` = the template's own palette (before the
 * override), used to carry its extra colours across a dark/light flip.
 */
export function deriveSystem(palette: Record<string, string>, changed: ReadonlySet<string> | null = null, from?: Record<string, string>): Derived {
  const p: Record<string, string> = {}
  for (const [k, v] of Object.entries(palette)) if (isHex(v)) p[ROLE_ALIASES[k] && !(ROLE_ALIASES[k]! in palette) ? ROLE_ALIASES[k]! : k] = v
  for (const [k, v] of Object.entries(palette)) if (isHex(v)) p[k] = v
  const ch = new Set<string>()
  for (const k of changed ?? []) ch.add(ROLE_ALIASES[k] ?? k)
  const computed = new Set<string>()
  // The page the template was made for (its own palette), to carry its extras across a dark/light flip.
  const old = { ink: from?.ink ?? p.ink, paper: from?.paper ?? p.paper }
  if (!p.paper) p.paper = "#ffffff"
  // A mid-tone paper leaves no room for text: move it toward the nearer end until ink can reach 7:1.
  if (ch.has("paper") && Math.max(contrast("#000000", p.paper), contrast("#ffffff", p.paper)) < INK_ON_PAPER + 0.5) {
    const light = contrast("#000000", p.paper) >= contrast("#ffffff", p.paper)
    p.paper = ensureContrast(p.paper, light ? "#000000" : "#ffffff", INK_ON_PAPER + 1)
    computed.add("paper")
  }
  if (!p.primary) p.primary = p.ink ?? "#111111"
  for (const k of SYSTEM_KEYS) {
    const stale = !ch.has(k) && DEPS[k]!.some((d) => ch.has(d) || computed.has(d))
    if (p[k] && !stale) {
      if (k === "ink" && (ch.has("ink") || ch.has("paper"))) {
        const safe = ensureContrast(p.ink!, p.paper!, INK_ON_PAPER)
        if (safe !== normHex(p.ink!)) {
          p.ink = safe
          computed.add("ink")
        }
      }
      continue
    }
    if (k === "paper" || k === "primary") continue
    const before = { ...p }
    p[k] = computeRole(k, p)
    computed.add(k)
    for (const r of FILL_ROLES) if (p[r] !== before[r]) computed.add(r) // a nudged fill
  }
  // Older names for contract roles (alert, line, good...) follow their role when the page changed under them:
  // status names as their readable text form (that is how templates use them), the rest as the role itself.
  if (ch.has("paper") || ch.has("ink")) {
    for (const [alias, role] of Object.entries(ROLE_ALIASES)) {
      if (!(alias in p) || ch.has(alias) || ch.has(role)) continue
      const v = (TEXT_ROLES as readonly string[]).includes(role) ? p[textKey(role)]! : p[role]!
      if (v !== p[alias]) {
        p[alias] = v
        computed.add(alias)
      }
    }
  }
  // Extras (keys outside the contract) follow a flip between a dark and a light page.
  if (old.ink && old.paper && ch.size && isDark(old.paper) !== isDark(p.paper!)) {
    for (const k of Object.keys(p)) {
      if (DEPS[k] || ch.has(k) || ROLE_ALIASES[k] || !isHex(p[k])) continue
      p[k] = remapExtra(p[k]!, { ink: old.ink, paper: old.paper }, p)
      computed.add(k)
    }
  }
  return { palette: p, computed }
}

/** The starter's shadcn tokens (bare HSL, `hsl(var(--primary))`), from a full palette. */
export function shadcnVars(p: Record<string, string>): Record<string, string> {
  const h = (k: string) => hslComponents(p[k]!)
  return {
    "--background": h("paper"),
    "--foreground": h("ink"),
    "--card": h("surface"),
    "--card-foreground": h("ink"),
    "--popover": h("surface"),
    "--popover-foreground": h("ink"),
    "--primary": h("primary"),
    "--primary-foreground": h("onPrimary"),
    "--secondary": h("surface"),
    "--secondary-foreground": h("ink"),
    "--muted": h("surface"),
    "--muted-foreground": h("muted"),
    "--accent": h("accent"),
    "--accent-foreground": h("onAccent"),
    "--destructive": h("error"),
    "--destructive-foreground": h("onError"),
    "--border": h("border"),
    "--input": h("borderStrong"),
    "--ring": h("primaryText"),
  }
}

// ------------------------------------------------------------------------------------------------ scales

const EASINGS: Record<NonNullable<MotionOptions["easing"]>, [string, string]> = {
  standard: ["cubic-bezier(0.22, 1, 0.36, 1)", "cubic-bezier(0.65, 0, 0.35, 1)"],
  snappy: ["cubic-bezier(0.16, 1, 0.3, 1)", "cubic-bezier(0.83, 0, 0.17, 1)"],
  gentle: ["cubic-bezier(0.33, 1, 0.68, 1)", "cubic-bezier(0.45, 0, 0.55, 1)"],
  linear: ["linear", "linear"],
}

/** The fx kit's presets per personality (mirrors src/motion.css; ms and px). */
export const MOTION_PRESETS = {
  calm: { fast: 180, base: 560, slow: 1200, stagger: 90, distance: 12, parallax: 0.12, tilt: 0, bounce: 0 },
  lively: { fast: 160, base: 420, slow: 900, stagger: 70, distance: 24, parallax: 0.25, tilt: 8, bounce: 0.15 },
  bold: { fast: 140, base: 380, slow: 800, stagger: 55, distance: 40, parallax: 0.45, tilt: 12, bounce: 0.3 },
} as const

const ELEVATION: Record<NonNullable<SystemOptions["elevation"]>, [string, string, string]> = {
  flat: ["none", "0 0 0 1px var(--brand-border)", "0 0 0 1px var(--brand-border-strong)"],
  soft: [
    "0 1px 2px color-mix(in oklab, var(--brand-ink) 8%, transparent)",
    "0 2px 6px color-mix(in oklab, var(--brand-ink) 8%, transparent), 0 10px 28px -8px color-mix(in oklab, var(--brand-ink) 16%, transparent)",
    "0 4px 12px color-mix(in oklab, var(--brand-ink) 10%, transparent), 0 28px 60px -16px color-mix(in oklab, var(--brand-ink) 26%, transparent)",
  ],
  crisp: [
    "0 1px 0 color-mix(in oklab, var(--brand-ink) 14%, transparent)",
    "0 0 0 1px var(--brand-border), 0 2px 0 color-mix(in oklab, var(--brand-ink) 12%, transparent)",
    "0 0 0 1px var(--brand-border-strong), 4px 4px 0 var(--brand-ink)",
  ],
  deep: [
    "0 2px 4px color-mix(in oklab, var(--brand-ink) 14%, transparent)",
    "0 8px 20px -4px color-mix(in oklab, var(--brand-ink) 26%, transparent)",
    "0 24px 64px -12px color-mix(in oklab, var(--brand-ink) 40%, transparent)",
  ],
}

const px = (n: number) => `${Math.round(n * 100) / 100}px`

/** CSS variables for the scales a system sets (none for the ones it leaves to the template). */
export function systemVars(s: SystemOptions | undefined | null, personality: keyof typeof MOTION_PRESETS = "lively"): Record<string, string> {
  const v: Record<string, string> = {}
  if (!s) return v
  if (s.radius !== undefined) {
    const r = s.radius
    Object.assign(v, {
      "--radius-xs": px(r * 0.25),
      "--radius-sm": px(r * 0.5),
      "--radius-md": px(r),
      "--radius-lg": px(r * 1.5),
      "--radius-xl": px(r * 2.5),
      "--radius-pill": "9999px",
      "--radius": `${Math.round((r / 16) * 1000) / 1000}rem`,
    })
  }
  if (s.space !== undefined) {
    for (const n of [1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24]) v[`--space-${n}`] = px(s.space * n)
    v["--section-y"] = px(s.space * 16)
  }
  if (s.type) {
    const base = s.type.base ?? 16
    const ratio = s.type.ratio ?? 1.25
    const steps: [string, number][] = [["xs", -2], ["sm", -1], ["base", 0], ["lg", 1], ["xl", 2], ["2xl", 3], ["3xl", 4], ["4xl", 5], ["5xl", 6], ["6xl", 7]]
    for (const [name, step] of steps) v[`--text-${name}`] = px(base * ratio ** step)
  }
  if (s.elevation) {
    const [a, b, c] = ELEVATION[s.elevation]
    Object.assign(v, { "--shadow-1": a, "--shadow-2": b, "--shadow-3": c })
  }
  if (s.motion) {
    const m = s.motion
    const pre = MOTION_PRESETS[m.personality ?? personality]
    const speed = m.speed ?? 1
    if (m.personality || m.speed !== undefined) {
      v["--motion-fast"] = `${Math.round(pre.fast * speed)}ms`
      v["--motion-base"] = `${Math.round(pre.base * speed)}ms`
      v["--motion-slow"] = `${Math.round(pre.slow * speed)}ms`
      v["--motion-stagger"] = `${Math.round(pre.stagger * speed)}ms`
    }
    if (m.easing) [v["--motion-ease"], v["--motion-ease-in-out"]] = EASINGS[m.easing]
    if (m.fx !== undefined || m.personality) {
      const fx = m.fx ?? 1
      v["--fx-intensity"] = String(fx)
      v["--motion-distance"] = px(pre.distance * fx)
      v["--motion-parallax"] = String(Math.round(pre.parallax * fx * 1000) / 1000)
      v["--motion-tilt"] = String(Math.round(pre.tilt * fx * 100) / 100)
      v["--motion-bounce"] = String(Math.round(pre.bounce * fx * 1000) / 1000)
    }
  }
  return v
}

// ------------------------------------------------------------------------------------------------ checks

export interface ContrastPair {
  fg: string
  bg: string
  min: number
}

/** The pairs the contract promises; used by the tests and the DESIGN.md generator. */
export function contractPairs(): ContrastPair[] {
  const pairs: ContrastPair[] = [
    { fg: "ink", bg: "paper", min: AA_TEXT },
    { fg: "ink", bg: "surface", min: AA_TEXT },
    { fg: "muted", bg: "paper", min: AA_TEXT },
    { fg: "muted", bg: "surface", min: AA_TEXT },
    { fg: "borderStrong", bg: "paper", min: AA_UI },
  ]
  for (const r of BASE_ROLES) if (r !== "border") pairs.push({ fg: onKey(r), bg: r, min: r === "borderStrong" ? AA_UI : AA_TEXT })
  for (const r of TEXT_ROLES) pairs.push({ fg: textKey(r), bg: "paper", min: AA_TEXT }, { fg: textKey(r), bg: "surface", min: AA_TEXT })
  return pairs
}

/** Pairs that miss their minimum (empty = the palette keeps the contract). */
export function contrastFailures(p: Record<string, string>): (ContrastPair & { ratio: number })[] {
  return contractPairs()
    .map((c) => ({ ...c, ratio: Math.round(contrast(p[c.fg]!, p[c.bg]!) * 100) / 100 }))
    .filter((c) => c.ratio < c.min)
}
