// @vitest-environment node
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { expect, test } from "vitest"

/**
 * The design tokens must stay bare HSL components.
 *
 * `tailwind.config.ts` consumes every token as `hsl(var(--name))`, so a value
 * written as `#FFFFFF` becomes `hsl(#FFFFFF)` — invalid, dropped by the
 * browser, leaving the element with a TRANSPARENT background. The app does not
 * turn dark; it vanishes, and whatever is behind the page shows through.
 *
 * Measured live 2026-09-13 on expense-tracker-sep13: `--background` had been
 * rewritten to `#FFFFFF` and both `html` and `body` computed to
 * `rgba(0, 0, 0, 0)`. Build, typecheck and the smoke test were all green —
 * nothing in the pipeline could see it, because the file is valid CSS and the
 * app renders fine, just with no ground under it.
 *
 * This is a text assertion on purpose: jsdom does not evaluate Tailwind, so a
 * rendered-colour check here would pass no matter what the tokens say.
 */
const css = readFileSync(join(__dirname, "globals.css"), "utf8")

/** `--name: <value>;` for every custom property, excluding CSS comments. */
const declarations = [...css.matchAll(/^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/gim)].map(
  ([, name, value]) => ({ name, value: value.trim() }),
)

test("the stylesheet declares design tokens at all", () => {
  // Guards the guard: a rename or a rewrite that removes every token would
  // otherwise make every assertion below vacuously true.
  expect(declarations.length).toBeGreaterThan(10)
})

test("no token is a hex colour, a named colour, or a wrapped hsl()", () => {
  const wrong = declarations.filter(({ name, value }) => {
    // `--radius: 0.5rem` and friends are not colours; only colour-shaped
    // mistakes matter here.
    if (!/^--(background|foreground|card|popover|primary|secondary|muted|accent|destructive|border|input|ring|chart)/.test(name)) {
      return false
    }
    return (
      value.startsWith("#") ||
      /^(white|black|transparent|currentcolor)$/i.test(value) ||
      /^(hsl|rgb|oklch|color)\(/i.test(value)
    )
  })

  expect(
    wrong.map((w) => `${w.name}: ${w.value}`),
    "Tailwind wraps these as hsl(var(--name)). Write the three HSL components alone, e.g. `0 0% 100%`.",
  ).toEqual([])
})
