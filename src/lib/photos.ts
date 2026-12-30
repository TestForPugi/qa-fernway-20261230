// Pugi's photographs for this site. Pugi writes src/pugi-images.json (never edit it).
// A slot is empty until its photo lands, or when none was found: <Photo> and <PhotoFrame> then render
// nothing, and the box around them goes too (src/lib/pugi-photo.ts). Never an <img> with an empty src,
// and never a caption in an empty box.
import manifest from "../pugi-images.json"
import { askPhoto } from "./pugi-photo"

export type PhotoSlot = "hero" | "gallery-1" | "gallery-2" | "gallery-3" | "gallery-4" | "gallery-5"

export interface Photo {
  src: string
  alt: string
  width?: number
  height?: number
  /** Smaller copies of the same photo, when Pugi made them: `srcSet` for <img>. */
  srcSet?: string
  /** Where the subject sits (CSS object-position), e.g. a face in a tall portrait: "50% 25%". */
  position?: string
}

type Stored = {
  src?: string
  alt?: string
  width?: number
  height?: number
  source?: string
  variants?: Array<{ src: string; width: number }>
  position?: string
}

/** The photograph Pugi placed in a slot, or undefined while it is still being drawn. */
export function photo(slot: PhotoSlot): Photo | undefined {
  const stored = (manifest as { slots?: Record<string, Stored | undefined> }).slots?.[slot]
  if (!stored?.src || stored.source === "placeholder") {
    askPhoto(slot)
    return undefined
  }
  const variants = (stored.variants ?? []).filter((v) => v?.src && v.width > 0)
  // The original joins its copies at its own width, so a wide screen still gets the full photo.
  const all = variants.length && stored.width ? [...variants, { src: stored.src, width: stored.width }] : variants
  const srcSet = all.length ? all.map((v) => `${v.src} ${v.width}w`).join(", ") : undefined
  askPhoto(slot, stored.src, variants.map((v) => v.src))
  const position = typeof stored.position === "string" && /^[0-9.]+% [0-9.]+%$/.test(stored.position) ? stored.position : undefined
  return { src: stored.src, alt: stored.alt ?? "", width: stored.width, height: stored.height, srcSet, ...(position ? { position } : {}) }
}
