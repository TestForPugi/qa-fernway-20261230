// Chart colours from the site's palette: --chart-1..5 when the page sets them, else series derived
// from --primary (hue steps), so every chart matches the site in light and dark.
import { useEffect, useState } from "react"

export interface ChartPalette {
  series: string[]
  grid: string
  axis: string
  ink: string
  surface: string
}

function parse(raw: string): [number, number, number] | undefined {
  const m = /^(-?[\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%/.exec(raw.trim())
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : undefined
}

const FALLBACK: ChartPalette = {
  series: ["hsl(222 47% 31%)", "hsl(172 45% 38%)", "hsl(32 80% 52%)", "hsl(350 60% 52%)", "hsl(262 30% 50%)"],
  grid: "hsl(214 32% 91%)",
  axis: "hsl(215 16% 47%)",
  ink: "hsl(222 47% 11%)",
  surface: "hsl(0 0% 100%)",
}

export function readChartPalette(): ChartPalette {
  if (typeof window === "undefined" || typeof getComputedStyle === "undefined") return FALLBACK
  const css = getComputedStyle(document.documentElement)
  const v = (n: string) => css.getPropertyValue(n)
  const primary = parse(v("--primary"))
  if (!primary) return FALLBACK
  const [h, s, l] = primary
  const dark = document.documentElement.classList.contains("dark")
  // A near-black or near-white primary (a monochrome site) still needs visible series.
  const sat = Math.max(s, 35)
  const lit = Math.min(Math.max(l, dark ? 55 : 32), dark ? 72 : 52)
  // Hue steps that read as distinct series; a step landing in violet-indigo (the stock AI palette)
  // is moved on to the next family unless the site's own primary is violet.
  const steps = [0, 150, 40, -40, 200]
  const violet = (x: number) => x >= 245 && x <= 295
  const hue = (d: number) => {
    const x = (h + d + 360) % 360
    return d !== 0 && violet(x) && !violet(h) ? (x + 60) % 360 : x
  }
  const derived = steps.map((d, i) => `hsl(${hue(d)} ${Math.max(28, sat - i * 4)}% ${lit + (i % 2) * (dark ? -6 : 8)}%)`)
  const series = derived.map((c, i) => {
    const own = parse(v(`--chart-${i + 1}`))
    return own ? `hsl(${own[0]} ${own[1]}% ${own[2]}%)` : c
  })
  const asHsl = (name: string, fb: string) => {
    const p = parse(v(name))
    return p ? `hsl(${p[0]} ${p[1]}% ${p[2]}%)` : fb
  }
  return {
    series,
    grid: asHsl("--border", FALLBACK.grid),
    axis: asHsl("--muted-foreground", FALLBACK.axis),
    ink: asHsl("--foreground", FALLBACK.ink),
    surface: asHsl("--card", FALLBACK.surface),
  }
}

/** The palette, re-read when the theme class or tokens change. */
export function useChartPalette(): ChartPalette {
  const [palette, setPalette] = useState(readChartPalette)
  useEffect(() => {
    setPalette(readChartPalette())
    if (typeof MutationObserver === "undefined") return
    const mo = new MutationObserver(() => setPalette(readChartPalette()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] })
    return () => mo.disconnect()
  }, [])
  return palette
}
