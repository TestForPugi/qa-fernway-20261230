/**
 * One brand contract, many sources. `toBrandOverride` takes any brand / design-system shape Pugi writes today and
 * returns the template contract (`BrandOverride`: name, logo, palette, fonts, system), sanitised by `cleanOverride`.
 * DESIGN-CONTRACT.md lists every source and the field mapping.
 *
 * Accepted (objects, or their JSON text):
 *   - the contract itself / catalogue Remix brand (`RemixBrand`) / the logo site's demo brand: passed through;
 *   - logo maker handoff v1 and brand-kit.json: { business.name | name, tokens{primary,secondary,surface,text},
 *     fonts{heading,body}, logo.svg.light };
 *   - logo maker recipe / mood palette / picked colours: { colours | {primary,secondary,surface,text} };
 *   - console ProjectBrand: { name, colours: [{ role, hex }], fonts{heading,body} };
 *   - Open Design: design-tokens.json ({ format: "od-design-tokens/v1", tokens: [{ name, value }] }), the
 *     console's OD catalogue entry ({ colors{surface,text,primary,secondary}, fonts, look, radius });
 *   - Pugi design-skills spec ({ colors{primary,secondary,success,warning,danger,surface,text}, fonts, rounded });
 *   - console Theme (packages/ui types/theme.ts: colors.primary.base, colors.surface.*, colors.status.*, config.fonts);
 *   - W3C design tokens ({ color: { primary: { $value } } }).
 * And text:
 *   - DESIGN.md (YAML front matter `colors / typography / rounded / spacing`, or the Open Design prose lines
 *     "- **Primary:** `#111111`" and "- **Families:** primary=Inter, display=...");
 *   - a tokens.css (Open Design / starter variable names: --bg --fg --surface --muted --border --accent ...).
 */
import { cleanOverride, type BrandOverride } from "@/lib/brand"
import { contrast, isHex, luminance } from "./color"
import type { SystemOptions } from "./system"

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === "object" && !Array.isArray(v)
const str = (v: unknown) => (typeof v === "string" ? v.trim() : undefined)
const hex = (v: unknown) => {
  const s = str(v)
  if (s && isHex(s)) return s
  // "#abc" in a string with words around it (DESIGN.md prose) or a {$value}.
  if (isObj(v)) return hex(v.$value ?? v.value ?? v.base ?? v.hex)
  return undefined
}
const pxNum = (v: unknown): number | undefined => {
  if (typeof v === "number") return v
  const s = str(v)
  if (!s) return undefined
  const m = /^(-?[\d.]+)\s*(px|rem)?$/.exec(s)
  if (!m) return undefined
  return Number(m[1]) * (m[2] === "rem" ? 16 : 1)
}
/** A CSS font stack's first family, unquoted ("'Inter', sans-serif" -> Inter). */
const family = (v: unknown) => {
  const s = str(v)
  if (!s) return undefined
  const first = s.split(",")[0]!.trim().replace(/^["']|["']$/g, "")
  return /^(serif|sans-serif|monospace|system-ui|ui-[a-z-]+|var\(.*)$/i.test(first) ? undefined : first
}

/** The second colour of a four-colour brand is an accent only when it can carry one (not a pale ground tint). */
function accentFrom(secondary: string | undefined, primary: string | undefined, paper: string | undefined): string | undefined {
  if (!secondary || (primary && secondary.toLowerCase() === primary.toLowerCase())) return undefined
  if (paper && contrast(secondary, paper) < 1.6) return undefined
  if (!paper && luminance(secondary) > 0.75) return undefined
  return secondary
}

function four(c: Obj): Obj {
  const primary = hex(c.primary)
  const paper = hex(c.surface ?? c.background ?? c.bg ?? c.paper)
  return {
    primary,
    accent: hex(c.accent) ?? accentFrom(hex(c.secondary), primary, paper),
    ink: hex(c.text ?? c.foreground ?? c.fg ?? c.ink),
    paper,
    success: hex(c.success),
    warn: hex(c.warning ?? c.warn),
    error: hex(c.danger ?? c.error ?? c.destructive),
    muted: hex(c.muted ?? c.mutedForeground),
    border: hex(c.border),
  }
}

function svgData(svg: unknown): string | undefined {
  const s = str(svg)
  if (!s || !s.startsWith("<svg") || s.length > 150_000) return undefined
  const b64 = btoa(unescape(encodeURIComponent(s)))
  return `data:image/svg+xml;base64,${b64}`
}

function scaleFrom(sourceScale: unknown): SystemOptions["type"] | undefined {
  const s = str(sourceScale)
  if (!s) return undefined
  const sizes = s.split(/[\/,\s]+/).map(Number).filter((n) => n > 0)
  if (sizes.length < 3) return undefined
  const base = sizes.reduce((a, b) => (Math.abs(b - 16) < Math.abs(a - 16) ? b : a))
  const ratios = sizes.slice(1).map((n, i) => n / sizes[i]!).filter((r) => r > 1)
  const ratio = ratios.length ? Math.exp(ratios.reduce((a, r) => a + Math.log(r), 0) / ratios.length) : undefined
  return { base, ...(ratio ? { ratio: Math.round(ratio * 1000) / 1000 } : {}) }
}

function compact<T extends Obj>(o: T): T {
  for (const k of Object.keys(o)) if (o[k] === undefined || (isObj(o[k]) && !Object.keys(o[k] as Obj).length)) delete o[k]
  return o
}

/** Open Design / starter CSS variable names -> contract. */
function fromVars(vars: Record<string, string>): Obj {
  const v = (...names: string[]) => names.map((n) => vars[n]).find((x) => x !== undefined)
  const primary = hex(v("--brand-primary", "--accent", "--primary"))
  const paper = hex(v("--brand-paper", "--bg", "--background"))
  const palette = compact({
    primary,
    accent: hex(v("--brand-accent", "--accent-2", "--secondary")),
    ink: hex(v("--brand-ink", "--fg", "--foreground", "--text")),
    paper,
    surface: hex(v("--brand-surface", "--surface", "--card")),
    muted: hex(v("--brand-muted", "--muted", "--fg-2")),
    border: hex(v("--brand-border", "--border")),
    onPrimary: hex(v("--brand-on-primary", "--accent-on", "--primary-foreground")),
    primaryHover: hex(v("--brand-primary-hover", "--accent-hover")),
    success: hex(v("--brand-success", "--success")),
    warn: hex(v("--brand-warn", "--warn", "--warning")),
    error: hex(v("--brand-error", "--danger", "--error", "--destructive")),
  })
  const radius = pxNum(v("--radius-md")) ?? pxNum(v("--radius"))
  const space = pxNum(v("--space-1"))
  const sizes = ["xs", "sm", "base", "lg", "xl", "2xl", "3xl", "4xl"].map((n) => pxNum(v(`--text-${n}`))).filter((n): n is number => !!n)
  const system: SystemOptions = compact({
    radius,
    space: space && space >= 2 && space <= 8 ? space : undefined,
    type: sizes.length >= 3 ? scaleFrom(sizes.join("/")) : undefined,
  })
  return compact({
    palette,
    fonts: compact({ display: family(v("--font-display")), body: family(v("--font-body", "--font-sans")), mono: family(v("--font-mono")) }),
    system,
  })
}

/** `--name: value;` pairs of a stylesheet (first wins: :root before dark blocks). */
export function cssVars(css: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const m of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(--[a-z0-9-]+)\s*:\s*([^;}]+)[;}]/gi)) if (!(m[1]! in out)) out[m[1]!] = m[2]!.trim()
  return out
}

/** A small YAML subset (nested maps by indent, scalars, inline `{ a: b }` maps): enough for DESIGN.md front matter. */
export function frontMatter(md: string): Obj | null {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(md.trimStart())
  if (!m) return null
  const root: Obj = {}
  const stack: { indent: number; obj: Obj }[] = [{ indent: -1, obj: root }]
  const scalar = (s: string): unknown => {
    const t = s.trim().replace(/\s+#.*$/, "")
    if (/^\{.*\}$/.test(t)) {
      const o: Obj = {}
      for (const part of t.slice(1, -1).split(",")) {
        const i = part.indexOf(":")
        if (i > 0) o[part.slice(0, i).trim().replace(/^["']|["']$/g, "")] = scalar(part.slice(i + 1))
      }
      return o
    }
    return t.replace(/^["']|["']$/g, "")
  }
  for (const line of m[1]!.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith("#") || line.trim().startsWith("-")) continue
    const indent = line.length - line.trimStart().length
    const i = line.indexOf(":")
    if (i < 0) continue
    const key = line.slice(0, i).trim().replace(/^["']|["']$/g, "")
    const rest = line.slice(i + 1)
    while (stack.length > 1 && stack[stack.length - 1]!.indent >= indent) stack.pop()
    const parent = stack[stack.length - 1]!.obj
    if (!rest.trim()) {
      const child: Obj = {}
      parent[key] = child
      stack.push({ indent, obj: child })
    } else parent[key] = scalar(rest)
  }
  return root
}

/** DESIGN.md: front matter when it has one, else the Open Design prose lines. */
function fromDesignMd(md: string): Obj {
  const fm = frontMatter(md)
  if (fm && (isObj(fm.colors) || isObj(fm.typography))) return fromSpec({ ...fm, name: undefined })
  const colors: Obj = {}
  for (const m of md.matchAll(/^\s*[-*]\s*\*\*([^*:]+?):?\*\*:?\s*[^#\n]*?`?(#[0-9a-f]{3,8})\b/gim)) {
    const label = m[1]!.toLowerCase()
    const role =
      /^(primary|brand|accent)\b/.test(label) && !colors.primary ? "primary"
      : /secondary|accent/.test(label) ? "secondary"
      : /background|canvas|^bg|page|paper/.test(label) ? "background"
      : /surface|card/.test(label) ? "surface2"
      : /^(text|ink|foreground|body text|fg)\b/.test(label) ? "text"
      : /muted|secondary text|meta/.test(label) ? "muted"
      : /border|hairline|divider/.test(label) ? "border"
      : /success/.test(label) ? "success"
      : /warn/.test(label) ? "warning"
      : /danger|error/.test(label) ? "danger"
      : undefined
    if (role && !colors[role]) colors[role] = m[2]
  }
  if (!colors.background && colors.surface2) colors.background = colors.surface2
  const fam = /\*\*Families:\*\*\s*([^\n]+)/i.exec(md)?.[1]
  const pick = (k: string) => (fam ? new RegExp(`${k}\\s*=\\s*([^,;\\n]+)`, "i").exec(fam)?.[1]?.trim() : undefined)
  return compact({
    palette: compact(four(colors)),
    fonts: compact({ display: family(pick("display") ?? pick("primary")), body: family(pick("body") ?? pick("primary")), mono: family(pick("mono")) }),
  })
}

/** Pugi design-skills front matter / design-systems.json spec / console OD catalogue entry. */
function fromSpec(s: Obj): Obj {
  const c = isObj(s.colors) ? s.colors : {}
  const look = isObj(s.look) ? s.look : {}
  const palette = compact(four({ ...c, muted: c.muted ?? look.muted, border: c.border ?? look.border }))
  if (hex(look.accentOn)) palette.onPrimary = hex(look.accentOn)
  const t = isObj(s.typography) ? s.typography : {}
  const fam = (k: string) => (isObj(t[k]) ? family((t[k] as Obj).fontFamily) : undefined)
  const f = isObj(s.fonts) ? s.fonts : {}
  const rounded = isObj(s.rounded) ? s.rounded : isObj(s.radius) ? s.radius : {}
  const spacing = isObj(s.spacing) ? s.spacing : {}
  const spaceSm = pxNum(spacing.xs) ?? pxNum(spacing.sm)
  return compact({
    name: str(s.name),
    palette,
    fonts: compact({
      display: family(f.display ?? f.heading) ?? fam("h1") ?? fam("display"),
      body: family(f.body) ?? fam("body-md") ?? fam("body"),
      mono: family(f.mono ?? f.label) ?? fam("mono") ?? fam("label-caps"),
    }),
    system: compact({
      radius: pxNum(rounded.md) ?? pxNum(rounded.DEFAULT),
      space: spaceSm && spaceSm >= 2 && spaceSm <= 8 ? spaceSm : undefined,
      type: scaleFrom(t.sourceScale ?? s.typeScale),
    } as Obj),
  })
}

/** Logo maker handoff v1 / brand-kit.json / recipe / mood palette / picked colours. */
function fromLogo(h: Obj): Obj {
  const business = isObj(h.business) ? h.business : {}
  const tokens = (isObj(h.tokens) ? h.tokens : isObj(h.colours) ? h.colours : h) as Obj
  const f = isObj(h.fonts) ? h.fonts : {}
  const logo = isObj(h.logo) ? h.logo : {}
  const svg = isObj(logo.svg) ? logo.svg : {}
  const inks = Array.isArray(logo.inks) ? logo.inks.map(hex).filter(Boolean) : []
  const palette = compact(four(tokens))
  // The logo's own strongest ink leads, as the console's brandPalette does.
  if (inks[0]) palette.primary = inks[0]
  const src = svgData(logo.onSurface === "dark" ? svg.dark : svg.light)
  return compact({
    name: str(business.name) ?? str(h.name),
    palette,
    fonts: compact({ display: family(f.heading ?? f.display), body: family(f.body) }),
    logo: src ? { src } : undefined,
  })
}

/** Console ProjectBrand: { name, colours: [{ role, hex }], fonts{heading,body}, logo }. */
function fromProjectBrand(b: Obj): Obj {
  const c: Obj = {}
  for (const x of b.colours as unknown[]) if (isObj(x) && str(x.role)) c[str(x.role)!] = hex(x.hex)
  const f = isObj(b.fonts) ? b.fonts : {}
  return compact({ name: str(b.name), palette: compact(four(c)), fonts: compact({ display: family(f.heading), body: family(f.body) }) })
}

/** Console Theme (packages/ui/src/types/theme.ts). */
function fromTheme(t: Obj): Obj {
  const c = t.colors as Obj
  const s = isObj(c.surface) ? c.surface : {}
  const i = isObj(c.interactive) ? c.interactive : {}
  const st = isObj(c.status) ? c.status : {}
  const p = isObj(c.primary) ? c.primary : {}
  const cfg = isObj(t.config) ? t.config : {}
  const f = isObj(cfg.fonts) ? cfg.fonts : {}
  return compact({
    palette: compact({
      primary: hex(p.base),
      onPrimary: hex(p.foreground),
      primaryHover: hex(p.hover),
      ink: hex(s.foreground),
      paper: hex(s.background),
      surface: hex(s.elevated),
      muted: hex(s.mutedForeground),
      border: hex(i.border),
      success: hex(st.success),
      warn: hex(st.warning),
      error: hex(st.error),
    }),
    fonts: compact({ display: family(f.heading), body: family(f.sans), mono: family(f.mono) }),
  })
}

/** W3C design tokens: { color: { primary: { $value } } } (or flat { primary: { $value } }). */
function fromDtcg(t: Obj): Obj {
  const c = (isObj(t.color) ? t.color : isObj(t.colors) ? t.colors : t) as Obj
  return compact({ palette: compact(four(c)) })
}

/** Which shape is this? (exported for the tests) */
export function detectFormat(input: unknown): string {
  if (typeof input === "string") {
    const s = input.trim()
    if (s.startsWith("{")) {
      try {
        return detectFormat(JSON.parse(s))
      } catch {
        return "unknown"
      }
    }
    if (/^---\r?\n/.test(s) || /^#\s/m.test(s)) return "design-md"
    if (/--[a-z0-9-]+\s*:/.test(s)) return "tokens-css"
    return "unknown"
  }
  if (!isObj(input)) return "unknown"
  if (input.format === "od-design-tokens/v1" && Array.isArray(input.tokens)) return "od-design-tokens"
  if (isObj(input.colors) && isObj((input.colors as Obj).surface) && isObj(input.metadata)) return "console-theme"
  if (Array.isArray(input.colours)) return "project-brand"
  if (isObj(input.tokens) || isObj(input.colours) || (input.v === 1 && isObj(input.business))) return "logo-handoff"
  if (isObj(input.colors) || isObj(input.typography) || isObj(input.rounded)) return "design-spec"
  if (isObj(input.palette) || isObj(input.fonts) || isObj(input.logo) || isObj(input.system) || typeof input.name === "string") return "contract"
  if (["primary", "secondary", "surface", "text"].every((k) => isHex(input[k]))) return "logo-colours"
  if (isObj(input.color) || Object.values(input).some((v) => isObj(v) && "$value" in v)) return "dtcg"
  return "unknown"
}

/** Any accepted brand / design-system source -> the template contract, sanitised. Null when nothing usable. */
export function toBrandOverride(input: unknown): BrandOverride | null {
  const kind = detectFormat(input)
  const obj = typeof input === "string" && input.trim().startsWith("{") ? (JSON.parse(input) as Obj) : (input as Obj)
  let raw: Obj
  switch (kind) {
    case "contract":
      raw = obj
      break
    case "logo-handoff":
    case "logo-colours":
      raw = fromLogo(obj)
      break
    case "project-brand":
      raw = fromProjectBrand(obj)
      break
    case "console-theme":
      raw = fromTheme(obj)
      break
    case "design-spec":
      raw = fromSpec(obj)
      break
    case "od-design-tokens":
      raw = fromVars(
        Object.fromEntries(
          (obj.tokens as unknown[]).filter(isObj).map((t) => [String(t.name).startsWith("--") ? String(t.name) : `--${t.name}`, String(t.value)]),
        ),
      )
      break
    case "dtcg":
      raw = fromDtcg(obj)
      break
    case "design-md":
      raw = fromDesignMd(input as string)
      break
    case "tokens-css":
      raw = fromVars(cssVars(input as string))
      break
    default:
      return null
  }
  return cleanOverride(raw)
}
