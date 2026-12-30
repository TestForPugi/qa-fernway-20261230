// The site's motion tokens, read from src/motion.css (one rhythm for every effect and chart).
// Personality: data-motion on <html> (calm | lively | bold), from .pugi/design/direction.json → motion.
// Settled after the intro (or the site's own switch): data-motion="off" (the personality waits in data-motion-was),
// see "Motion settles by itself" below.
import { useEffect, useState } from "react"
import { useReducedMotion } from "motion/react"

export type MotionPersonality = "calm" | "lively" | "bold"
export type Ease = [number, number, number, number]

export interface MotionTokens {
  personality: MotionPersonality
  /** Seconds, ready for motion's `transition.duration`. */
  fast: number
  base: number
  slow: number
  ease: Ease
  easeInOut: Ease
  /** Seconds between staggered children. */
  stagger: number
  /** Pixels an entering element travels. */
  distance: number
  /** 0..1, how far parallax layers drift. */
  parallax: number
  /** Degrees of pointer tilt (0 = none). */
  tilt: number
  /** 0..1 spring bounce. */
  bounce: number
  /**
   * 0..1.5, the design system's effect intensity (--fx-intensity, src/design/tokens.css). distance, parallax, tilt
   * and bounce above already carry it (a brand's `system.motion.fx` writes them scaled); effects with their own
   * amplitudes (particle counts, glow strength) multiply by it. 0 under reduced motion.
   */
  intensity?: number
  /** The visitor asked for reduced motion (the system setting). Scroll layouts and entrances follow it. */
  reduced: boolean
  /** The light loops stand still: reduced motion, the intro settled (SETTLE_MS), or the site's own switch. */
  paused: boolean
  /** Films and 3D scenes stand still: reduced motion or the site's own switch (they have their own button otherwise). */
  held: boolean
}

const PRESETS: Record<MotionPersonality, Omit<MotionTokens, "personality" | "reduced" | "paused" | "held">> = {
  calm: { fast: 0.18, base: 0.56, slow: 1.2, ease: [0.33, 1, 0.68, 1], easeInOut: [0.45, 0, 0.55, 1], stagger: 0.09, distance: 12, parallax: 0.12, tilt: 0, bounce: 0 },
  lively: { fast: 0.16, base: 0.42, slow: 0.9, ease: [0.22, 1, 0.36, 1], easeInOut: [0.65, 0, 0.35, 1], stagger: 0.07, distance: 24, parallax: 0.25, tilt: 8, bounce: 0.15 },
  bold: { fast: 0.14, base: 0.38, slow: 0.8, ease: [0.16, 1, 0.3, 1], easeInOut: [0.83, 0, 0.17, 1], stagger: 0.055, distance: 40, parallax: 0.45, tilt: 12, bounce: 0.3 },
}

function seconds(raw: string, fallback: number): number {
  const v = raw.trim()
  if (!v) return fallback
  const n = Number.parseFloat(v)
  if (!Number.isFinite(n)) return fallback
  return v.endsWith("ms") ? n / 1000 : v.endsWith("s") ? n : n / 1000
}

function number(raw: string, fallback: number): number {
  const n = Number.parseFloat(raw)
  return Number.isFinite(n) ? n : fallback
}

function bezier(raw: string, fallback: Ease): Ease {
  const m = /cubic-bezier\(([^)]+)\)/.exec(raw)
  if (!m) return fallback
  const p = m[1]!.split(",").map((x) => Number.parseFloat(x))
  return p.length === 4 && p.every(Number.isFinite) ? (p as Ease) : fallback
}

/** The personality on <html data-motion>, lively when absent (while paused it waits in data-motion-was). */
export function motionPersonality(): MotionPersonality {
  if (typeof document === "undefined") return "lively"
  const root = document.documentElement
  const p = root.dataset.motion === "off" ? root.dataset.motionWas : root.dataset.motion
  // ("none" while paused: the page had no personality, lively.)
  return p === "calm" || p === "bold" ? p : "lively"
}

/** The tokens as they stand now (CSS variables win over the preset). */
export function readMotionTokens(reduced = false): MotionTokens {
  const personality = motionPersonality()
  const d = PRESETS[personality]
  const paused = reduced || isMotionOff()
  const held = reduced || isMotionHeld()
  if (typeof window === "undefined" || typeof getComputedStyle === "undefined") return { personality, reduced, paused, held, ...d }
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name)
  const t: MotionTokens = {
    personality,
    reduced,
    paused,
    held,
    fast: seconds(v("--motion-fast"), d.fast),
    base: seconds(v("--motion-base"), d.base),
    slow: seconds(v("--motion-slow"), d.slow),
    ease: bezier(v("--motion-ease"), d.ease),
    easeInOut: bezier(v("--motion-ease-in-out"), d.easeInOut),
    stagger: seconds(v("--motion-stagger"), d.stagger),
    distance: number(v("--motion-distance"), d.distance),
    parallax: number(v("--motion-parallax"), d.parallax),
    tilt: number(v("--motion-tilt"), d.tilt),
    bounce: number(v("--motion-bounce"), d.bounce),
    intensity: Math.min(1.5, Math.max(0, number(v("--fx-intensity"), 1))),
  }
  if (reduced) return { ...t, distance: 0, parallax: 0, tilt: 0, bounce: 0, stagger: 0, intensity: 0 }
  return t
}

/** The tokens for a component; re-read when the theme or personality changes. */
export function useMotionTokens(): MotionTokens {
  const reduced = useReducedMotion() ?? false
  const [tokens, setTokens] = useState(() => readMotionTokens(reduced))
  useEffect(() => {
    setTokens(readMotionTokens(reduced))
    if (typeof MutationObserver === "undefined") return
    const mo = new MutationObserver(() => setTokens(readMotionTokens(reduced)))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion", "data-motion-hold", "class", "style"] })
    return () => mo.disconnect()
  }, [reduced])
  return tokens
}

/** A mouse or trackpad (not touch): pointer effects only run here; phones get the scroll or tap version. */
export function useFinePointer(): boolean {
  const query = "(hover: hover) and (pointer: fine)"
  const [fine, setFine] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(query).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(query)
    if (!mq) return
    const on = () => setFine(mq.matches)
    on()
    mq.addEventListener?.("change", on)
    return () => mq.removeEventListener?.("change", on)
  }, [])
  return fine
}

/** A motion transition built from the tokens. */
export function tokenTransition(t: MotionTokens, speed: "fast" | "base" | "slow" = "base", delay = 0) {
  return { duration: t[speed], ease: t.ease, delay }
}

/**
 * Whether a block has been seen: true once any part of it enters the screen, or once it is already
 * ABOVE the screen (a fast scroll or an anchor jump skipped past it), and true at once where there is
 * no IntersectionObserver. Entrances use it so content never stays hidden or faded (showcase 08.11:
 * reveals left whole sections at low opacity after a fast scroll).
 */
export function useSeen(ref: { current: Element | null }, margin = "0px 0px -8% 0px"): boolean {
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    if (typeof IntersectionObserver === "undefined") return setSeen(true)
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting || e.boundingClientRect.bottom < 0) setSeen(true)
      },
      { rootMargin: margin, threshold: 0 },
    )
    io.observe(el)
    // A block already above the fold edge when the page opens (a reload mid-page) is shown at once.
    if (el.getBoundingClientRect().bottom < 0) setSeen(true)
    return () => io.disconnect()
  }, [ref, seen, margin])
  return seen
}


// ---------------------------------------------------------------- Motion settles by itself (WCAG 2.2.2)
// Anything that moves by itself for more than five seconds must be pausable by the visitor. The kit never lays a
// page-wide "pause" button over the site (no other site builder does, and visitors read it as a bug); instead:
//   - reduced motion (the system setting): nothing moves by itself, from the first frame;
//   - every light loop (marquees, the wall, aurora, canvas fields, shimmer, beams, orbits, rotating and typed words,
//     drifts) plays as the page's intro and settles where it is after SETTLE_MS: data-motion="off" on <html> (the
//     personality waits in data-motion-was), so no motion runs longer than five seconds and no control is needed;
//   - a long-running film or 3D scene keeps playing and carries its own small pause button inside its frame
//     (`useScenePause` + `ScenePauseButton`), never a floating page pill.
// Entrances and scroll-driven effects are the visitor's own movement and keep working after the settle. A site with
// its own switch (a footer link) calls `setMotionOff()`; that stops the films and scenes too.

/** How long the light loops play before they settle (WCAG 2.2.2: under five seconds of motion once they start). */
export const SETTLE_MS = 4500

/** True while motion is stopped on this page: settled after its intro, or the site's own switch. */
export function isMotionOff(): boolean {
  return typeof document !== "undefined" && document.documentElement.dataset.motion === "off"
}

/** True while the site's own switch (not the intro settle) holds motion: films and 3D scenes stop for it too. */
export function isMotionHeld(): boolean {
  return isMotionOff() && document.documentElement.dataset.motionHold === "site"
}

/** The site's own switch: stop (true) or play (false) everything that moves by itself, films and scenes included. */
export function setMotionOff(off: boolean): void {
  if (typeof document === "undefined") return
  const root = document.documentElement
  if (off) {
    if (!isMotionOff()) pauseRoot(root)
    root.dataset.motionHold = "site"
  } else if (isMotionOff()) {
    resumeRoot(root)
    armSettle()
  }
  syncVideos()
}

/** The personality waits in data-motion-was ("none" when the page had none); motion.css keeps its tokens from there. */
function pauseRoot(root: HTMLElement) {
  root.dataset.motionWas = root.dataset.motion || "none"
  root.dataset.motion = "off"
}

/** The page's own personality comes back; a page that had none is left with none. */
function resumeRoot(root: HTMLElement) {
  const was = root.dataset.motionWas
  if (was && was !== "none") root.dataset.motion = was
  else delete root.dataset.motion
  delete root.dataset.motionWas
  delete root.dataset.motionHold
}

function reducedBySystem(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
}

/** True once the light loops have settled after their intro (not the site's switch). */
function isSettled(): boolean {
  return isMotionOff() && document.documentElement.dataset.motionHold === "settled"
}

/**
 * Muted looping videos the kit does not frame (a film written straight into a page, or passed into a kit layout's
 * media slot) stand still under reduced motion and while the site's own switch holds motion, and play again after;
 * one that starts in that state (autoplay, a late mount) is caught and undone. One without its own controls also
 * settles with the light loops after the intro: nothing then moves past five seconds without a control (Codex on
 * #683). A kit film carries its own pause button and is left alone.
 */
function videoStill(v: HTMLVideoElement): boolean {
  return isMotionHeld() || reducedBySystem() || (!v.controls && (isSettled() || v.dataset.fxSpent !== undefined))
}

/**
 * A plain film without controls plays its own intro even where no light loop runs the page's clock (a 3D hero
 * beside a SplitScreen video): it stops on its own after SETTLE_MS (Codex on #683).
 */
function settleVideo(v: HTMLVideoElement) {
  if (v.controls || v.dataset.fxSpent !== undefined || v.dataset.fxClock !== undefined || typeof window === "undefined") return
  if (document.documentElement.dataset.fxSettle === "none") return
  v.dataset.fxClock = ""
  window.setTimeout(() => {
    delete v.dataset.fxClock
    if (v.controls) return
    v.dataset.fxSpent = ""
    if (!v.paused) {
      v.pause()
      v.dataset.fxPaused = ""
    }
  }, SETTLE_MS)
}

function syncVideos() {
  if (typeof document === "undefined") return
  for (const v of Array.from(document.querySelectorAll<HTMLVideoElement>("video[loop]"))) {
    if (!v.muted || v.dataset.fxOwn !== undefined) continue
    const still = videoStill(v)
    if (still && !v.paused) {
      v.pause()
      v.dataset.fxPaused = ""
    } else if (!still && v.dataset.fxPaused !== undefined) {
      delete v.dataset.fxPaused
      // jsdom (the starter's render test) returns no promise from play().
      Promise.resolve(v.play()).catch(() => {})
    } else if (!still && !v.paused) settleVideo(v)
  }
}

if (typeof document !== "undefined") {
  // `play` does not bubble: caught on the way down, for every film on the page, now and later.
  document.addEventListener(
    "play",
    (e) => {
      const v = e.target
      if (!(v instanceof HTMLVideoElement) || !v.loop || !v.muted || v.dataset.fxOwn !== undefined) return
      if (!videoStill(v)) return settleVideo(v)
      v.pause()
      v.dataset.fxPaused = ""
    },
    true,
  )
  // A film that started before this module loaded (a lazily loaded hero) is caught now (Codex on #683).
  syncVideos()
  // The old page-wide button kept a visitor's "off" in localStorage; nothing reads it any more.
  try {
    window.localStorage.removeItem("pugi-motion")
  } catch {
    // Storage blocked: nothing was kept.
  }
}

if (typeof window !== "undefined") window.matchMedia?.("(prefers-reduced-motion: reduce)").addEventListener?.("change", syncVideos)

/** True while the light loops must stand still (reduced motion, settled, or the site's switch); re-renders on change. */
export function useMotionPaused(): boolean {
  return useMotionTokens().paused
}

let autoMotion = 0
let mounts = 0
let seenMounts = 0
let settleTimer: number | undefined
let syncQueued = false
/** The light effects mounted now, by id; those that were on the page when it settled (their intro is spent). */
let nextEffect = 0
const liveEffects = new Set<number>()
let settledEffects = new Set<number>()

/** Starts the intro clock when it is not running and motion is playing. */
function armSettle() {
  if (settleTimer !== undefined || typeof window === "undefined" || autoMotion === 0 || isMotionOff()) return
  // The effects library's previews keep playing (`<html data-fx-settle="none">`); never on a customer's site.
  if (document.documentElement.dataset.fxSettle === "none") return
  settleTimer = window.setTimeout(() => {
    settleTimer = undefined
    if (autoMotion > 0 && !isMotionOff()) {
      pauseRoot(document.documentElement)
      document.documentElement.dataset.motionHold = "settled"
      settledEffects = new Set(liveEffects)
      syncVideos()
    }
  }, SETTLE_MS)
}

function syncSettle() {
  syncQueued = false
  const arrived = mounts > seenMounts
  seenMounts = mounts
  if (autoMotion === 0) {
    if (settleTimer !== undefined) window.clearTimeout(settleTimer)
    settleTimer = undefined
    return
  }
  // New effects on a fresh view (a route change: every effect that had its intro is gone) get their own short
  // intro. A late section beside effects that already settled starts settled: the motion is page-wide, and a second
  // run would move those again with no control (Codex on #683). The site's switch is never overridden.
  const root = document.documentElement
  const spentStillShown = [...settledEffects].some((id) => liveEffects.has(id))
  if (arrived && isMotionOff() && root.dataset.motionHold === "settled" && !spentStillShown) {
    resumeRoot(root)
    syncVideos()
  }
  armSettle()
}

/** Batched to the next task: a route change unmounts and mounts effects in one go. */
function queueSync() {
  if (syncQueued || typeof window === "undefined") return
  syncQueued = true
  window.setTimeout(syncSettle, 0)
}

/**
 * Call in every light effect that moves by itself (a loop, a drift, a long settle): while one is mounted the intro
 * clock runs and the loops settle after SETTLE_MS. `active` false (nothing looping in this configuration) does not
 * count. Films and 3D scenes use `useScenePause` instead.
 */
export function useAutoMotion(active = true): void {
  useEffect(() => {
    if (!active) return
    const id = ++nextEffect
    liveEffects.add(id)
    autoMotion++
    mounts++
    queueSync()
    return () => {
      liveEffects.delete(id)
      autoMotion--
      queueSync()
    }
  }, [active])
}

// ---------------------------------------------------------------- A film's or a 3D scene's own pause button
// In its own module (scene-pause.ts), so the 3D heroes can be laid beside an older motion.ts (Codex on #683).
export { pauseLabels, useScenePause, useFilm, ScenePauseButton } from "./scene-pause"
