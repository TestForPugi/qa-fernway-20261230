// Where to find us: Google's keyless map embed by address, the way the leaders' sites ship it
// (prod 14.11, "Sharp & Co. Barbers": OpenStreetMap blocked Pugi sites' tiles, so every map showed
// the block image "403 Access blocked — App is not following the tile usage policy").
//   - One lazy `<iframe>` from google.com/maps with `output=embed`: no key, no script, no tile server,
//     served to any origin and framed by the console's preview without a word of setup.
//   - With `lat`/`lng` the pin is at the exact point; without them Google finds the address itself.
//   - Under the frame: the address as real text and an "Open in Maps" link for directions.
// The frame is in the palette (border, rounded, the muted ground shows while it loads), so the
// section belongs to the page. Nothing animates, nothing to break on a phone.
import { cn } from "@/lib/utils"

export function SiteMap({
  address,
  lat,
  lng,
  zoom = 15,
  label,
  openLabel = "Open in Maps",
  className,
}: {
  /** The street address, shown under the map and used to find the place when there are no coordinates. */
  address: string
  lat?: number
  lng?: number
  /** 13 (district) .. 17 (street). */
  zoom?: number
  /** The place's name under the map (the business name). */
  label?: string
  /** The link's words in the site's language ("Открыть на карте"). */
  openLabel?: string
  className?: string
}) {
  const exact = lat !== undefined && lng !== undefined && Number.isFinite(lat) && Number.isFinite(lng)
  const query = encodeURIComponent(exact ? `${lat},${lng}` : address)
  const z = Math.round(Math.min(18, Math.max(3, zoom)))
  const embed = `https://www.google.com/maps?q=${query}&z=${z}&output=embed`
  const href = `https://www.google.com/maps/search/?api=1&query=${query}`
  return (
    <figure className={cn("overflow-hidden rounded-2xl border border-border bg-muted", className)}>
      <div className="relative">
      {/* A drawn street sketch under the frame: what shows while the map loads, and in screenshots, where the embed is hidden. */}
      <svg aria-hidden="true" className="absolute inset-0 h-full w-full text-foreground" viewBox="0 0 420 200" preserveAspectRatio="xMidYMid slice">
        <rect width="420" height="200" fill="currentColor" opacity="0.04" />
        <path d="M0 150 C80 135 150 160 230 140 S360 120 420 132 L420 200 L0 200Z" fill="currentColor" opacity="0.06" />
        <g fill="none" stroke="currentColor" strokeLinecap="round" opacity="0.18">
          <path d="M-10 70 L430 52" strokeWidth="9" />
          <path d="M120 -10 L160 210" strokeWidth="7" />
          <path d="M300 -10 L270 210" strokeWidth="6" />
          <path d="M-10 118 L430 104" strokeWidth="4" />
          <path d="M40 -10 L70 210 M210 -10 L215 210 M360 -10 L385 210 M-10 25 L430 12 M-10 170 L430 160" strokeWidth="2.5" />
        </g>
        <g transform="translate(213 82)">
          <circle r="22" fill="hsl(var(--primary))" opacity="0.15" />
          <path d="M0 6 C-9 -4 -12 -9 -12 -14 a12 12 0 0 1 24 0 c0 5 -3 10 -12 20Z" fill="hsl(var(--primary))" />
          <circle cy="-14" r="4.5" fill="hsl(var(--background))" />
        </g>
      </svg>
      <iframe
        data-map-frame=""
        src={embed}
        title={label ? `${label}, ${address}` : address}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        className="relative block aspect-[16/10] h-auto w-full border-0 md:aspect-[21/9]"
      />
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-3 bg-background p-4 text-sm">
        <span>
          {label ? <strong className="block font-medium text-foreground">{label}</strong> : null}
          <span className="text-muted-foreground">{address}</span>
        </span>
        <a href={href} target="_blank" rel="noopener noreferrer" className="rounded-full bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">
          {openLabel}
        </a>
      </figcaption>
    </figure>
  )
}
