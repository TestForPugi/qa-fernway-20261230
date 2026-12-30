# Motion and charts: part of the design system

Effects here are not stickers. Like the palette (src/globals.css) and the font
pair (src/theme.css), motion is one system for the whole site:

1. **The record.** The concept step writes `.pugi/design/direction.json` with a
   `motion` block: `personality` (calm | lively | bold), `durations` (fast, base,
   slow in ms), `easing` (out, inOut as cubic-bezier numbers), `stagger` (ms),
   `intensity` (parallax 0..1, tilt degrees, distance px) and `signature` (one
   effect from the kit).
2. **The tokens.** `data-motion="<personality>"` on `<html>` in index.html picks
   the preset in `src/motion.css`; change a value there to tune every effect
   at once. Keep the variable names.
3. **The wrappers.** Every component in `src/components/fx` and
   `src/components/charts` reads the tokens (`useMotionTokens()` in
   `fx/motion.ts`), so all effects share one rhythm, and charts take their
   colours from the palette (`useChartPalette()`) and their animation from the
   same tokens.
4. **The customer's picks win.** When a message names effects the customer
   chose in the effects library, use exactly those (no extra signature, no
   others), place each where it fits, and say where in the closing summary.

## Personalities

| | calm | lively | bold |
|---|---|---|---|
| For | clinics, law, finance, care, quiet luxury | most businesses, cafés, shops, studios | festivals, nightlife, sport, launches, showpieces |
| Durations | slow, soft | medium | quick, snappy |
| Travel | 12 px | 24 px | 40 px |
| Tilt / parallax | none / slight | 8° / medium | 12° / deep |
| Never | tilt, magnetic, shader, flight path, marquee | more than one signature | two heavy effects in view |

## Composition grammar

- **Exactly one signature moment** per site (FlightPath, ShaderGradient,
  ParallaxLayers, ZoomHero, PinnedSteps, HorizontalGallery, ProductMock, or a
  KineticHeadline on a quiet site). It goes where the story peaks: usually the
  hero, sometimes the "how it works" story.
- **One polish layer**, the same in every section: the same Reveal distance and
  timing, the same hover lift, the same link underline. Not every section needs
  an entrance; content may simply be there.
- **No two heavy effects in view at once**; at most three heavy effects on a page.
- Section roles and what they may carry: hero (one signature, a magnetic main
  button), proof (marquee, reveal), features (stagger, tilt, spotlight), gallery
  (image reveal, horizontal gallery), pricing (border beam on ONE plan, count-up),
  stats (count-up, sparkline, charts), CTA (magnetic button, aurora), footer
  (underline only).
- **Charts only where there is real data** (stats, dashboards, apps): a title, a
  one-line takeaway, at most 5 series or slices.
- **Motion only from the kit** (and `motion/react` for what it lacks). Never
  GSAP or `@gsap/*`: its licence excludes tools that build sites without code,
  so an import, a script tag or an install of it is refused.

## Performance and access

- Transform and opacity only; nothing animates width, height, top or margin.
- The hero headline and hero photo are visible in the first frame (never inside
  `Reveal`); heavy pieces load after first paint (the shader, Lenis, the chart
  library are lazy), and their space is reserved, so nothing shifts.
- `prefers-reduced-motion`: every wrapper has its still version; loops pause.
  Without it, loops play as the intro and settle after 4.5 s (below).
- Phones: pointer effects become plain elements; scroll effects stay; pinned
  sections become stacked or swipe rows.
- Every chart carries a hidden data table; every looping row pauses on hover
  and focus.

## Motion settles by itself (WCAG 2.2.2, the EU accessibility act)

Anything that moves by itself for more than five seconds must be pausable by
the visitor. The kit does it without a page-wide button (never add a floating
"pause" pill: visitors read it as a bug, and no other builder shows one):

- **Reduced motion.** Under `prefers-reduced-motion: reduce` nothing moves by
  itself from the first frame; every wrapper has its still version.
- **Light loops settle after their intro.** Every effect that moves by itself
  (marquees, the testimonial wall, aurora, shader, mesh, particles and the
  other canvas fields, beams, orbits, shimmer, typewriter, rotating words,
  drifts) calls `useAutoMotion()`. They play as the page's intro and, after
  `SETTLE_MS` (4.5 s), hold where they are: `data-motion="off"` on `<html>`
  (the personality waits in `data-motion-was`). Nothing jumps; entrances and
  scroll-driven effects (the visitor's own movement) keep working. New effects
  (a route change) get their own short intro.
- **Films and 3D scenes keep playing** and carry their own small round pause
  button inside their frame, bottom right (`useFilm` / `useScenePause` +
  `<ScenePauseButton />`; the kit's film and 3D wrappers already do). A
  background video you write yourself uses `useFilm`; never a page-fixed
  control.
- **In your own code.** Read `useMotionTokens().paused` (or
  `useMotionPaused()`) for a light loop and stop it where it is when it turns
  true; call `useAutoMotion()` so the intro clock runs. A looping CSS class in
  `src/motion.css` gets its `:root[data-motion="off"]` line
  (`animation-play-state: paused`, never a new layout). A site with its own
  switch (a footer link) calls `setMotionOff(true | false)`; that stops films
  and scenes too (`useMotionTokens().held`).

## Page craft (what the showcase builds got wrong, 08.11)

- **Rhythm.** Every section is `section-space` (64 px phone, 96 px desktop; the
  same as `py-16 md:py-24`). No spacer divs, no extra margins between sections.
- **Scroll sections fit their content.** A pinned or scroll-driven section is
  as tall as its steps need (PinnedSteps sizes itself); never a screen with
  nothing on it.
- **Card rows.** Cards side by side are equal height (`h-full flex flex-col`)
  and their buttons sit on one line at the bottom (`mt-auto`).
- **Entrances end visible.** Reveal, Stagger and ImageReveal always finish at
  full opacity, even after a fast scroll; never leave text faded.
- **Numbers are counted.** A stat counts the page's own data
  (`<CountUp to={speakers.length} />`), and always shows its final value.
- **Invented details, said to the owner.** Example names, prices, dates and
  figures are written as plain values: no marker, no footer line, no "Example",
  "Demo" or "Sample" badges in the sections; the closing message tells the owner.
- **Maps.** `<SiteMap address lat lng />`: Google's keyless map embed by address
  in a light frame, the address and an Open in Maps link under it. Never a
  hand-written map frame or a tile server (OpenStreetMap blocks sites).

## The second wave (08.11): when to reach for it

- **First screens** (pick one): TypeMaskHero (one ownable word), SplitScreen
  (one photo, one message), LetterboxReveal (cinematic still), KineticGrid
  (many good photos), ImageTrail (a visual brand), FlashlightReveal (night,
  mystery), TiltStack (product screens), BlobMorph (soft brand, no photo).
- **Scroll stories**: ScrollScrub (a process in 3-6 pictures), PinnedTimeline
  (dated history), PortalZoom (arriving somewhere), DepthGallery (a show of
  works), PathDraw (steps down a page). Each is heavy-or-pinned: one per page.
- **Headline type**: FlipLetters, Typewriter, HighlightSweep (<Mark> the two or
  three words that matter). Never two of them on one page.
- **Cards and controls**: BentoGrid, FlipCard, Accordion, DragCarousel,
  BeforeAfter. Real buttons, inputs and regions; they work with keys and touch.
- **Fields** (behind one section, never two): DotWave, TopoLines,
  SoftParticles, Halftone.
- **Feedback**: viewTransition for tabs and theme switches, MagneticNav,
  SmoothAnchors on one-page sites, SubmitButton and Toaster on every form.
  CursorBlend only on bold sites.

## The cinematic page (09.11): one continuous scene

For a premium brief whose subject the kit has (a private jet, a superyacht, a
sailboat, a GT car), the page is not a stack of sections on white: it is ONE
scene. `<CinematicScene model>` holds a stage pinned behind the whole page; the
scroll flies the camera through six shots (establishing, a close pass, the
profile, dusk, night, the closing frame) and the light turns from day to night.

- Every section is a `<CinematicChapter>`: hero (centred, no panel), story
  (left, glass), the offer as a row of glass cards (bottom, xl), benefits
  (right), questions (left, Accordion), the closing call (centred, a glass
  form), then the footer (`height="auto"`).
- No section backgrounds, no `bg-background` blocks, no other heavy effect.
  The copy colour follows the light (ink by day, white at dusk and night) by
  itself; cards are translucent (`bg-white/30 backdrop-blur-xl`).
- It paints a still first, loads three.js after the page, shows stills under
  reduced motion and on weak devices, and adds the model's credit line.

The full list with import lines, weights and fallbacks: CATALOG.md.
