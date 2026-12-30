// Photographs inside effects (PUG-217). A Pugi photograph is passed with its slot (`src={photo(slot)?.src}` next to
// `slot={slot}`): the shown <img> carries the slot for Pugi's photo check, and with no src, or once its file fails,
// only the runtime's hidden marker is left in its place, so no broken or empty image ever shows and a box that held
// nothing but the photo goes with it (src/lib/pugi-photo.ts). A picture of the site's own (no slot) leaves nothing.
import { useState } from "react"
import { missingPhoto } from "@/lib/pugi-photo"

export type FxPhotoState = { shown: boolean; failed: () => void }

/** The photograph's state: shown while it has a src whose file has not failed; a new src tries again. */
export function useFxPhoto(src?: string): FxPhotoState {
  const [failedSrc, setFailedSrc] = useState<string>()
  return { shown: Boolean(src) && failedSrc !== src, failed: () => setFailedSrc(src) }
}

/** The attribute that marks a Pugi photograph's <img> with its slot; nothing for the site's own pictures. */
export function photoMark(slot?: string): Record<string, string> {
  return slot ? { "data-pugi-photo": slot } : {}
}

/** In place of a photograph that is not there: the hidden marker for a Pugi slot, nothing otherwise. */
export function FxMissing({ slot, src }: { slot?: string; src?: string }) {
  return slot ? <span {...missingPhoto(slot, src ? "failed" : "empty")} /> : null
}

/**
 * For an effect that draws its photograph itself (a canvas, a CSS background): a hidden <img> of the same file, so
 * Pugi's check judges the file and a failing one is noticed. Only for a Pugi slot.
 */
export function FxPhotoProbe({ slot, src, onError }: { slot?: string; src?: string; onError: () => void }) {
  return slot && src ? <img hidden alt="" src={src} {...photoMark(slot)} onError={onError} /> : null
}
