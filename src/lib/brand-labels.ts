import { bestOn, contrast, isHex } from "../design/color"

/**
 * Labels on a brand-coloured fill (CEO 09.12: «Book a table» on the grill, a red logo's primary in both the button's
 * fill and its label). A template's buttons hard-code their label colour for their own palette; once the fill takes the
 * brand's primary, a label under 4.5 : 1 on it is set to the readable one (dark ink or white). Pure on the colours.
 */
export function labelOn(fill: string, label: string): string | null {
  if (!isHex(fill) || !isHex(label) || contrast(label, fill) >= 4.5) return null
  return bestOn(fill, ["#ffffff", "#111111"])
}

const rgbHex = (css: string): string | null => {
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/.exec(css.trim())
  if (!m || (m[4] !== undefined && Number(m[4]) < 0.5)) return null
  return "#" + [m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, "0")).join("")
}

/** Every button and link that sits on a filled background gets a readable label (`labelOn`). */
export function fixBrandLabels(root: ParentNode = document) {
  for (const el of root.querySelectorAll<HTMLElement>("a, button, [role=button]")) {
    const cs = getComputedStyle(el)
    const fill = rgbHex(cs.backgroundColor)
    const label = rgbHex(cs.color)
    if (!fill || !label) continue
    const better = labelOn(fill, label)
    if (better) el.style.setProperty("color", better, "important")
  }
}

