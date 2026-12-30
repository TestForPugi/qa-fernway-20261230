// A Pugi photograph with its frame: the frame's size, ratio, rounding and background go on <PhotoFrame>,
// never on a box around <Photo>, so a slot with no photograph leaves no empty frame. Keep it.
import type { HTMLAttributes } from "react"
import { photo, type PhotoSlot } from "@/lib/photos"
import { missingPhoto } from "@/lib/pugi-photo"
import { cn } from "@/lib/utils"
import { Photo } from "./photo"

type Props = Omit<HTMLAttributes<HTMLDivElement>, "children"> & {
  slot: PhotoSlot
  /** The one photo on the first screen (the hero): loads first, never lazily. */
  priority?: boolean
  /** How wide the photo shows, for the browser's pick of size. */
  sizes?: string
  /** Classes for the photo inside the frame (its fit, its position); the frame itself takes `className`. */
  imgClassName?: string
}

/** The frame and its photograph, or nothing at all while the slot has none or once its file fails to load. */
export function PhotoFrame({ slot, priority, sizes, imgClassName, className, ...rest }: Props) {
  if (!photo(slot)) return <span {...missingPhoto(slot, "empty")} />
  return (
    <div className={cn("relative overflow-hidden", className)} {...rest}>
      <Photo slot={slot} priority={priority} sizes={sizes} className={cn("h-full w-full", imgClassName)} />
    </div>
  )
}
