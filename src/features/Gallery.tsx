import { useCallback, useEffect, useRef, useState } from "react"
import { CaretLeft, CaretRight, X } from "@phosphor-icons/react"
import { ImageReveal } from "@/components/fx"
import { site, type GalleryItem } from "../site.config"

type Filter = "all" | GalleryItem["tag"]
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "nails", label: "Nails" },
  { id: "hair", label: "Hair" },
]

/** Tile shapes of the bento grid, in order; the first tile is the big one. */
const SPANS = ["md:col-span-2 md:row-span-2", "md:row-span-2", "", "", "md:col-span-2", "md:col-span-2"]
const ROT = ["-rotate-3", "rotate-2", "-rotate-2", "rotate-3", "-rotate-1", "rotate-2"]

export function filterGallery(items: GalleryItem[], f: Filter) {
  return f === "all" ? items : items.filter((i) => i.tag === f)
}

export function Gallery() {
  const [filter, setFilter] = useState<Filter>("all")
  const [open, setOpen] = useState<number | null>(null)
  const items = filterGallery(site.gallery, filter)

  return (
    <section id="gallery" aria-labelledby="gallery-title" className="section-space bg-[var(--paper)]">
      <div className="mx-auto max-w-[1360px] px-5 md:px-10">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <h2 id="gallery-title" className="plume-display text-[clamp(3.5rem,8vw,7.5rem)]">Fresh off the chair</h2>
          <div className="flex gap-2" role="group" aria-label="Show">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`plume-focus h-11 rounded-full border-2 border-[var(--plum)] px-5 font-semibold transition-colors ${filter === f.id ? "bg-[var(--plum)] text-[var(--butter)]" : "hover:bg-[var(--blush)]"}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <ul className={`mt-12 grid auto-rows-[260px] grid-cols-1 gap-5 sm:grid-cols-2 md:auto-rows-[240px] ${filter === "all" ? "md:grid-cols-4" : "md:auto-rows-[360px] md:grid-cols-3"}`} data-testid="gallery-grid">
          {items.map((item, i) => {
            const photo = site.photos[item.photo]
            return (
              <li key={item.id} className={`relative ${filter === "all" ? SPANS[i] ?? "" : ""}`}>
                <button type="button" onClick={() => setOpen(i)} className="plume-focus group relative block h-full w-full overflow-hidden rounded-[1.75rem] border-2 border-[var(--plum)] text-left" aria-label={`Open: ${item.caption}`}>
                  <ImageReveal src={photo.src} alt={photo.alt} width={1024} height={1024} className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]" />
                </button>
                <p className={`sticker pointer-events-none absolute bottom-4 left-4 max-w-[80%] rounded-full bg-[var(--butter)] px-3.5 py-1.5 text-sm font-semibold ${ROT[i % ROT.length]}`}>
                  {item.caption}
                </p>
              </li>
            )
          })}
        </ul>
      </div>
      {open !== null && items[open] && <Lightbox items={items} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </section>
  )
}

function Lightbox({ items, index, onIndex, onClose }: { items: GalleryItem[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const item = items[index]
  const photo = site.photos[item.photo]
  const step = useCallback((d: number) => onIndex((index + d + items.length) % items.length), [index, items.length, onIndex])
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    ref.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
      if (e.key === "ArrowRight") step(1)
      if (e.key === "ArrowLeft") step(-1)
    }
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("keydown", onKey)
      prev?.focus()
    }
  }, [onClose, step])
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={item.caption} className="fixed inset-0 z-50 grid place-items-center bg-[var(--plum)]/90 p-4 outline-none" onClick={onClose}>
      <figure className="relative w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
        <img src={photo.src} alt={photo.alt} width={1024} height={1024} className="blob-b aspect-square w-full border-[3px] border-[var(--butter)] object-cover" />
        <figcaption className="mt-4 text-center text-[var(--paper)]">
          <span className="plume-display text-3xl">{item.caption}</span>
          <span className="mt-1 block">by {item.by}</span>
        </figcaption>
        <button type="button" onClick={onClose} aria-label="Close" className="plume-focus absolute right-0 top-0 grid h-12 w-12 place-items-center rounded-full bg-[var(--butter)] text-[var(--plum)]">
          <X size={20} weight="bold" />
        </button>
        <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className="plume-focus absolute left-0 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-[var(--paper)] text-[var(--plum)]">
          <CaretLeft size={20} weight="bold" />
        </button>
        <button type="button" onClick={() => step(1)} aria-label="Next photo" className="plume-focus absolute right-0 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-[var(--paper)] text-[var(--plum)]">
          <CaretRight size={20} weight="bold" />
        </button>
      </figure>
    </div>
  )
}
