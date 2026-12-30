/**
 * Colour maths for the design system: hex in, hex out. WCAG 2.x contrast (relative luminance), OKLab mixing
 * (the same space the templates' CSS `color-mix(in oklab, ...)` uses), and "nudge until it reads" helpers.
 */
export type RGB = [number, number, number]

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i

export function isHex(v: unknown): v is string {
  return typeof v === "string" && HEX.test(v)
}

/** #rgb, #rgba, #rrggbb, #rrggbbaa -> [r, g, b] 0..255 (alpha dropped: tokens are opaque). */
export function hexToRgb(hex: string): RGB {
  let v = hex.replace("#", "")
  if (v.length <= 4) v = v.split("").map((c) => c + c).join("")
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16)) as RGB
}

export function rgbToHex([r, g, b]: RGB): string {
  return "#" + [r, g, b].map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("")
}

/** Normalises any accepted hex to lower-case #rrggbb. */
export function normHex(hex: string): string {
  return rgbToHex(hexToRgb(hex))
}

const lin = (c: number) => {
  const s = c / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}
const unlin = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(lin) as RGB
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio, 1..21. */
export function contrast(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

type Lab = [number, number, number]

function toOklab(hex: string): Lab {
  const [r, g, b] = hexToRgb(hex).map(lin) as RGB
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

function fromOklab([L, a, b]: Lab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return rgbToHex([
    unlin(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    unlin(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    unlin(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ])
}

/** `color-mix(in oklab, a <weight*100>%, b)`. */
export function mix(a: string, b: string, weight: number): string {
  const A = toOklab(a)
  const B = toOklab(b)
  return fromOklab([0, 1, 2].map((i) => A[i]! * weight + B[i]! * (1 - weight)) as Lab)
}

/** OKLab lightness 0..1. */
export function lightness(hex: string): number {
  return toOklab(hex)[0]
}

export function isDark(hex: string): boolean {
  return luminance(hex) < 0.18
}

/**
 * `fg` moved toward black or white (whichever side gives more room against `bg`) just far enough to reach
 * `ratio`; keeps the hue as long as it can. Returns `fg` itself when it already reads.
 */
export function ensureContrast(fg: string, bg: string, ratio: number): string {
  if (contrast(fg, bg) >= ratio) return normHex(fg)
  const towards = contrast("#000000", bg) >= contrast("#ffffff", bg) ? "#000000" : "#ffffff"
  let lo = 0
  let hi = 1
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (contrast(mix(towards, fg, mid), bg) >= ratio) hi = mid
    else lo = mid
  }
  const out = mix(towards, fg, hi)
  return contrast(out, bg) >= ratio ? out : towards
}

/** The first candidate that reaches `ratio` on `bg`, else the one with the most contrast. */
export function bestOn(bg: string, candidates: string[], ratio = 4.5): string {
  for (const c of candidates) if (contrast(c, bg) >= ratio) return normHex(c)
  return normHex(candidates.reduce((a, b) => (contrast(b, bg) > contrast(a, bg) ? b : a)))
}

/** Bare HSL components ("h s% l%") for the starter's shadcn tokens (`hsl(var(--primary))`). */
export function hslComponents(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map((c) => c / 255) as RGB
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
