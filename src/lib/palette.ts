import type { CSSProperties } from "react"
import type { SiteConfig } from "../site.config"

/** "#F6D9D3" -> "10 65% 90%" (the HSL triplet the theme tokens use). */
export function hexToHsl(hex: string): string {
  const v = hex.replace("#", "")
  const n = parseInt(v.length === 3 ? v.split("").map((c) => c + c).join("") : v, 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  let h = 0
  let s = 0
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    h *= 60
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`
}

/** The palette in site.config as CSS variables: the brand's own names plus the theme tokens the kit reads. */
export function paletteVars(p: SiteConfig["palette"]): CSSProperties {
  return {
    "--blush": p.blush,
    "--plum": p.plum,
    "--butter": p.butter,
    "--paper": p.paper,
    "--berry": p.berry,
    "--blush-deep": p.blushDeep,
    "--background": hexToHsl(p.blush),
    "--foreground": hexToHsl(p.plum),
    "--card": hexToHsl(p.paper),
    "--card-foreground": hexToHsl(p.plum),
    "--primary": hexToHsl(p.plum),
    "--primary-foreground": hexToHsl(p.butter),
    "--accent": hexToHsl(p.butter),
    "--accent-foreground": hexToHsl(p.plum),
    "--secondary": hexToHsl(p.blushDeep),
    "--secondary-foreground": hexToHsl(p.plum),
    "--ring": hexToHsl(p.berry),
    "--border": hexToHsl(p.blushDeep),
    "--muted": hexToHsl(p.blush),
  } as CSSProperties
}
