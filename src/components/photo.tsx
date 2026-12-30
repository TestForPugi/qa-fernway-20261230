// Every Pugi photograph on the page goes through <Photo>, or <PhotoFrame> when it has a frame. Keep it.
import { useState, type ImgHTMLAttributes } from "react"
import { photo, type PhotoSlot } from "@/lib/photos"
import { missingPhoto } from "@/lib/pugi-photo"
import { cn } from "@/lib/utils"

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "alt" | "width" | "height" | "srcSet"> & {
  slot: PhotoSlot
  /** The one photo on the first screen (the hero): loads first, never lazily. */
  priority?: boolean
  /** How wide the photo shows, for the browser's pick of size, e.g. "(min-width: 768px) 50vw, 100vw". */
  sizes?: string
}

/**
 * The slot's photograph, or nothing while it has none or once its file fails to load (the layout must
 * read well without it). Nothing is one hidden marker: the box around it goes too (src/lib/pugi-photo.ts).
 */
export function Photo({ slot, priority = false, sizes, className, onError, style, ...rest }: Props) {
  const p = photo(slot)
  // The failure belongs to the file, so another photo here tries again. 1: a smaller copy failed, so the
  // full photo alone; 2: the photo itself failed.
  const [failure, setFailure] = useState<{ src: string; stage: 1 | 2 }>()
  if (!p) return <span {...missingPhoto(slot, "empty")} />
  const failed = failure?.src === p.src ? failure.stage : 0
  if (failed >= 2) return <span {...missingPhoto(slot, "failed")} />
  const srcSet = failed === 0 ? p.srcSet : undefined
  // React 18 passes the lower-case attribute through; the camel-case prop only arrived in React 19.
  const fetchPriority = { fetchpriority: priority ? "high" : "auto" } as Record<string, string>
  return (
    // Attribute order matters: React 18 writes them in this order and the browser starts the download the moment
    // `src` lands, so loading/decoding/fetchpriority and the srcset/sizes pick come first, `src` last.
    <img
      data-pugi-photo={slot}
      loading={priority ? "eager" : "lazy"}
      decoding={priority ? "sync" : "async"}
      {...fetchPriority}
      sizes={srcSet ? (sizes ?? (priority ? "100vw" : "(min-width: 768px) 50vw, 100vw")) : undefined}
      srcSet={srcSet}
      src={p.src}
      alt={p.alt}
      width={p.width}
      height={p.height}
      className={cn("object-cover", className)}
      style={p.position ? { objectPosition: p.position, ...style } : style}
      onError={(event) => {
        setFailure({ src: p.src, stage: failed === 0 && p.srcSet ? 1 : 2 })
        onError?.(event)
      }}
      {...rest}
    />
  )
}
