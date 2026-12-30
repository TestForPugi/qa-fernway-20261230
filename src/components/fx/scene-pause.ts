// A film's or a 3D scene's own small pause button (#683). Its own module, reading only <html data-motion>: the 3D
// heroes import it from here, so a site whose motion.ts was laid before it (or carries the owner's own code) gets the
// heroes without its motion.ts being rewritten (Codex on #683). motion.ts re-exports it for the kit's light films.
import { createElement, useEffect, useRef, useState } from "react"
import { useReducedMotion } from "motion/react"

/**
 * Motion stopped on this page by anything but the light loops' intro settle: the site's own switch
 * (`setMotionOff`, data-motion-hold="site"), or an older kit's page-wide pause. Films and scenes stand still for it.
 */
function heldOnPage(): boolean {
  if (typeof document === "undefined") return false
  const root = document.documentElement
  return root.dataset.motion === "off" && root.dataset.motionHold !== "settled"
}

/** Reduced motion (the system setting) or the page's hold; re-renders on change. */
function useHeld(): boolean {
  const reduced = useReducedMotion() ?? false
  const [page, setPage] = useState(heldOnPage)
  useEffect(() => {
    setPage(heldOnPage())
    if (typeof MutationObserver === "undefined") return
    const mo = new MutationObserver(() => setPage(heldOnPage()))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-motion", "data-motion-hold"] })
    return () => mo.disconnect()
  }, [])
  return reduced || page
}

const LABELS: Record<string, readonly [pause: string, play: string]> = {
  en: ["Pause motion", "Play motion"],
  ru: ["Остановить анимацию", "Включить анимацию"],
  uk: ["Зупинити анімацію", "Увімкнути анімацію"],
  de: ["Bewegung anhalten", "Bewegung abspielen"],
  fr: ["Mettre les animations en pause", "Relancer les animations"],
  es: ["Pausar animaciones", "Reanudar animaciones"],
  it: ["Metti in pausa le animazioni", "Riprendi le animazioni"],
  pt: ["Pausar animações", "Retomar animações"],
  pl: ["Zatrzymaj animacje", "Wznów animacje"],
  nl: ["Animaties pauzeren", "Animaties afspelen"],
}

/** The button's name in the page's language (`<html lang>`); `data-pause-label` / `data-play-label` on <html> win. */
export function pauseLabels(): { pause: string; play: string } {
  const root = typeof document === "undefined" ? undefined : document.documentElement
  const lang = (root?.lang || "en").slice(0, 2).toLowerCase()
  const [pause, play] = LABELS[lang] ?? LABELS.en!
  return { pause: root?.dataset.pauseLabel || pause, play: root?.dataset.playLabel || play }
}

/**
 * A long-running film or 3D scene: plays until the visitor presses its own button. `still` is what the scene follows
 * (reduced motion, the site's switch, or the button); `button` is false when the system or the site already keeps
 * it still (then there is nothing to press).
 */
export function useScenePause(): { still: boolean; stopped: boolean; toggle: () => void; button: boolean } {
  const held = useHeld()
  const [stopped, setStopped] = useState(false)
  return { still: held || stopped, stopped, toggle: () => setStopped((s) => !s), button: !held }
}

/**
 * A kit film (a muted looping background video): plays until its own button stops it, still under reduced motion
 * and the site's switch. Spread `ref` and `data-fx-own` on the <video>, `autoPlay={!film.pause.still}`, and lay
 * `<ScenePauseButton pause={film.pause} />` in its frame.
 */
export function useFilm(src?: string) {
  const pause = useScenePause()
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (pause.still) v.pause()
    else Promise.resolve(v.play()).catch(() => {})
  }, [pause.still, src])
  return { ref, pause }
}

const SVG_NS = "http://www.w3.org/2000/svg"
// Stopped: the play triangle (what a press does next); playing: the two pause bars.
const PLAY_D = "M4.5 2.8v10.4a.6.6 0 0 0 .92.5l8.1-5.2a.6.6 0 0 0 0-1L5.42 2.3a.6.6 0 0 0-.92.5Z"
const PAUSE_D = "M4 2.5h2.6v11H4zM9.4 2.5H12v11H9.4z"

/**
 * The small round button in the corner of a film or 3D scene (inside its frame, never fixed to the page): a real
 * <button> (keys, touch, screen readers), 40 px, its name in the page's language. Put it last inside the
 * `relative` frame: `<ScenePauseButton pause={p} />`.
 */
export function ScenePauseButton({ pause, className }: { pause: ReturnType<typeof useScenePause>; className?: string }) {
  if (!pause.button) return null
  const words = pauseLabels()
  return createElement(
    "button",
    {
      type: "button",
      className: className ? `fx-scene-pause ${className}` : "fx-scene-pause",
      "aria-label": pause.stopped ? words.play : words.pause,
      "data-state": pause.stopped ? "paused" : "playing",
      onClick: pause.toggle,
    },
    createElement("svg", { xmlns: SVG_NS, viewBox: "0 0 16 16", "aria-hidden": "true", focusable: "false" }, createElement("path", { fill: "currentColor", d: pause.stopped ? PLAY_D : PAUSE_D })),
  )
}
