# Design contract (template brand slot + design system)

One shape carries a brand into a niche template, whoever sends it: the catalogue Remix (`window.__PUGI_BRAND__`
written into index.html), the logo site's live demos (`?brand=` and `postMessage`), the console's logo → site flow,
and the engine when it writes `site.config.ts`. It is the brand slot's `Brand` (src/lib/brand.ts), extended
backward-compatibly with more palette roles, a mono font and an optional `system` block.

Code: `src/lib/brand.ts` (slot, sanitising, injection), `src/design/system.ts` (roles, derivation, scales),
`src/design/color.ts` (contrast maths), `src/design/adapter.ts` (other formats), `src/design/tokens.css` (CSS
defaults), `tailwind.config.ts` (class names). Tests: `src/design/*.test.ts`, `src/lib/brand.test.ts`.

## 1. The shape

```ts
interface Brand {                       // site.config.ts `brand`, and every override (all fields optional there)
  name: string                          // ≤ 60 chars
  logo?: { src: string; alt?: string; width?: number; height?: number } | null   // https:, data:image/…, or /path
  palette: {                            // hex only (#rgb #rgba #rrggbb #rrggbbaa); keys /^[a-z][a-zA-Z0-9]{0,23}$/
    primary: string; accent: string; ink: string; paper: string   // the four every template has
    surface?: string; raised?: string; muted?: string; border?: string; borderStrong?: string
    success?: string; warn?: string; error?: string
    onPrimary?: string; primaryHover?: string; primaryText?: string   // … per role, see §2
    [templateExtra: string]: string     // a template's own extras (crust, wash, …) → --brand-<kebab>
  }
  fonts?: { display?: string; body?: string; mono?: string; href?: string }   // plain family names; href = fonts.googleapis.com/css2
  system?: {                            // scales; every field optional, missing = the template's own
    radius?: number                     // px 0..40   → --radius-xs/sm/md/lg/xl/pill, --radius
    space?: number                      // px 2..8    → --space-1..24 (= n × unit), --section-y
    type?: { base?: number; ratio?: number }   // px 14..20, ratio 1.067..1.5 → --text-xs..6xl
    elevation?: "flat" | "soft" | "crisp" | "deep"                // → --shadow-1..3
    motion?: { personality?: "calm" | "lively" | "bold"; speed?: number /*0.5..2*/;
               easing?: "standard" | "snappy" | "gentle" | "linear"; fx?: number /*0..1.5*/ }
  }
}
```

Everything is sanitised (`cleanOverride` → `cleanSystem`): non-hex colours, unsafe logo URLs, font names with
anything but letters/digits/space/hyphen, non-Google font sheets, out-of-range numbers and unknown enums are
dropped or clamped. Palette capped at 48 keys.

## 2. Colour roles and CSS variables

Palette key `camelCase` → CSS `--brand-<kebab-case>`; Tailwind `brand-<kebab>` (`bg-brand-primary`,
`text-brand-on-primary`, `hover:bg-brand-primary-hover`, `text-brand-accent-text`, `border-brand-border`).

| Role | What it is | Pair / guarantee |
|---|---|---|
| `primary` | main action, brand colour | `onPrimary` 4.5:1 on it; `primaryHover`; `primaryText` 4.5:1 as text |
| `accent` | second brand colour, highlights | `onAccent`, `accentHover`, `accentText` |
| `ink` | text colour | 7:1 on `paper` whenever ink or paper was overridden |
| `paper` | page ground | a mid-tone paper is pushed light/dark until ink can reach 7:1 |
| `surface` | raised ground: cards, panels | ink 4.5:1 on it |
| `raised` | a card lifted off the page: lighter than paper on a light page, a step toward ink on a dark one (keeps a card a card when an override flips the page dark) | ink 4.5:1 on it |
| `muted` | secondary text | 4.5:1 on paper, surface, a 10 % ink tint and a 12 % primary tint |
| `border` | hairlines (decorative) | — |
| `borderStrong` | input outlines, UI edges | 3:1 on paper and surface |
| `success` `warn` `error` | status | `onX`, `xHover`, `xText` (as text) |

Every role R has `onR` and `rHover`; `primary/accent/success/warn/error` also have `rText` (readable on paper,
surface, the ink tint and the role's own 14 % and 25 % tints — pills, selected rows). A fill so mid-tone that neither black
nor white reaches 4.5:1 is nudged the smallest step so its label reads.

Starter (shadcn) tokens follow on an override: `--background --foreground --card --popover --primary(-foreground)
--secondary --muted(-foreground) --accent(-foreground) --destructive --border --input --ring` (bare HSL).

Scales (`theme.css` + `tokens.css`): `--font-display/body/mono`, `--text-xs..6xl`, `--radius-xs/sm/md/lg/xl/pill`,
`--space-1..24`, `--shadow-1..3`, `--motion-fast/base/slow`, `--motion-ease(-in-out)`, `--motion-distance/
parallax/tilt/bounce`, `--fx-intensity`. Tailwind: `rounded-ds-md`, `p-ds-4`, `text-ds-lg`, `shadow-ds-2`,
`duration-ds-base`, `ease-ds`.

## 3. Derivation rules (partial overrides)

1. **No override** → exactly what the slot always wrote (palette + fonts). `tokens.css` fills names a template
   does not define, at `:where(:root)` (zero specificity), so a template's own `:root` values always win. Adding
   the contract to a template changes nothing on screen.
2. **Override with palette keys** → merged over the template's palette; every derived key whose sources changed is
   recomputed unless the override set it too (new `primary` → new `onPrimary`, `primaryHover`, `primaryText`;
   new `paper`/`ink` → new `surface`, `muted`, `border*`, every `on*` and `*Text`). Keys the override did not touch
   and whose sources did not change keep the template's values (a logo that sends no accent keeps the
   template's accent).
3. **Dark ↔ light flip** (paper changes polarity) → the template's extra colours (bands, washes) are carried to the
   same place between the new paper and ink, keeping a little of their hue, with ink ≥ 7:1 on them. Older status
   names (`alert`, `danger`, `warning`, `good`, `line`) follow their role (`alert` → `errorText`).
4. **`system`** → only the scales it names change; layout, radius feel and motion stay the template's otherwise.
   `motion.personality` sets `<html data-motion>`; `fx` scales the fx kit's travel/parallax/tilt/bounce
   (`useMotionTokens().intensity`); reduced motion still zeroes all of it.
5. Overrides stack (load-time `__PUGI_BRAND__`, then `?brand=`, then each `pugi:brand` message) and are always
   derived from the template's own brand, never from a previous derivation.

6. **Colours edited in `site.config.ts` but not in `brand.css`** (a Remix folds the brand into the config and drops
   the inline script): on load the slot compares each palette key with the stylesheet's `:root --brand-<key>` and
   derives as if those keys were an override (`editedInConfig`). A template as shipped has the two equal (its brand
   test), so nothing changes for it.

Writing a template so a brand reads: text in `ink`/`muted`/`*-text` roles, fills with their `on-*` pair, hover via
`*-hover`. Template defaults for derived roles go in `brand.css :root` (e.g. `--brand-primary-text:
color-mix(in oklab, var(--brand-primary) 82%, var(--brand-ink))`); an override replaces them with checked values.
`lint-tokens.mjs <id>` lists raw colour literals outside tokens (warn level in `check.sh`).

## 4. Injection paths

| Path | Where | Notes |
|---|---|---|
| `window.__PUGI_BRAND__ = {...}` | before the app script | catalogue Remix writes `<script data-pugi-brand>` (admin-api `withRemixBrand`) |
| `?brand=<base64url JSON>` | page URL / iframe src | logo site demos (`encodeBrand`); data: logos stay out of the URL |
| `postMessage({ type: "pugi:brand", brand })` | parent frame | the page answers `{ type: "pugi:brand-ready" }` |
| `site.config.ts` `brand` | Remix / engine | the permanent home; same shape |

## 5. Other formats (`toBrandOverride` in src/design/adapter.ts)

| Source | Its fields | → contract |
|---|---|---|
| Catalogue Remix `RemixBrand` (admin-api remix-brand.ts) | name, logo{src,width,height}, palette, fonts{display,body,href} | as is |
| Logo site demo brand `DemoBrand` (logo-web lib/niche-sites.ts) | name, logo{src,alt}, palette{primary,accent?,ink,paper}, fonts | as is |
| Logo maker handoff v1 / brand-kit.json (brand-kit handoff.ts) | business.name, tokens{primary,secondary,surface,text}, fonts{heading,body}, logo.svg, logo.inks | name, primary (logo's first ink leads), accent = secondary only if it can carry one, paper = surface, ink = text, display = heading, logo = svg as data: URI |
| Logo recipe / MoodPalette / picked colours | colours or {primary,secondary,surface,text} | as above |
| Console `ProjectBrand` (projectBrand.ts) | colours[{role,hex}], fonts{heading,body} | role background → paper, text → ink |
| Console `Theme` (packages/ui types/theme.ts) | colors.primary.{base,foreground,hover}, surface.{background,foreground,elevated,mutedForeground}, interactive.border, status.*, config.fonts{heading,sans,mono} | primary/onPrimary/primaryHover, paper, ink, surface, muted, border, success/warn/error, display/body/mono |
| Pugi design-skills DESIGN.md front matter / design-systems.json | colors{primary,secondary,success,warning,danger,surface,text}, typography.{h1,body-md,label-caps}.fontFamily, sourceScale, rounded.md, spacing.sm | palette, fonts, system.type (base nearest 16, geometric ratio), system.radius, system.space |
| Open Design DESIGN.md prose | `- **Primary:** \`#hex\``, `- **Families:** primary=…, display=…, mono=…` | palette roles by label, fonts |
| Open Design tokens.css / design-tokens.json | --bg --surface --fg --muted --border --accent --accent-hover --accent-on --success --warn --danger --font-* --radius-md --space-1 --text-* | paper, surface, ink, muted, border, primary, primaryHover, onPrimary, status, fonts, system |
| Console OD catalogue entry (odDesignSystems.ts) | colors{surface,text,primary,secondary}, fonts, look{muted,border,accentOn}, radius | palette, fonts, system.radius |
| W3C design tokens | color.<role>.$value | palette |

## 6. Field-name mismatches (not resolved here)

- **secondary vs accent.** Logo maker, Open Design, design-skills and the console say `secondary`; the slot says
  `accent`. In the logo maker `secondary` is often a pale ground tint, not an accent; the adapter only maps it when
  it is distinguishable from paper (same rule as logo-web `demoBrand`). Senders should send `accent`.
- **surface / text vs paper / ink.** Logo maker `surface` = page ground = our `paper`; our `surface` is a raised card
  ground. `text` = `ink`. The console's `ProjectBrand` says `background`. Mapped by the adapter; the template contract
  keeps `paper` / `ink`.
- **heading vs display.** Logo maker and console say `fonts.heading`; the slot, Open Design and BrandKit say `display`.
- **`system` and `fonts.mono` are dropped by the catalogue Remix.** admin-api `cleanRemixBrand` (PR #3264) keeps only
  name, logo{src,width,height}, palette (≤ 16 keys) and fonts{display,body,href}; it also drops `logo.alt`. A Remix
  therefore carries colours, fonts and logo but not scales or motion. To carry them, `cleanRemixBrand` needs
  `system` (with the same clamps as `cleanSystem`) and `fonts.mono`; the 16-key palette cap is fine (derived roles
  are computed, not sent).
- **Logo maker `headingWeight`** has no slot field (templates set their own weights).
- **Status names**: design-skills/OD `warning`/`danger`, the console `warning`/`error`, older templates
  `alert`/`good`; contract `warn`/`error`/`success`. Aliases are accepted on input.
- **Older templates without the slot** (brand-preview.ts `brandMap`, PR #3264) take only primary/accent/ink/paper
  and fonts; derived roles and `system` reach only templates on `useBrand`.
