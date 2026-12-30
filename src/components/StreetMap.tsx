import { MapPin } from "@phosphor-icons/react"
import { site } from "../site.config"

/** A drawn neighbourhood sticker map (no tiles, no third-party frame), with a link out to a real map app. */
export function StreetMap() {
  const b = site.business
  const href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address)}`
  return (
    <figure className="sticker relative h-full min-h-[420px] md:min-h-[340px] overflow-hidden rounded-[1.75rem] bg-[var(--paper)]">
      <svg viewBox="0 0 640 420" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" role="img" aria-label={`Map: ${b.name} on Lindgren Avenue, two blocks from the subway`}>
        <rect width="640" height="420" fill="var(--paper)" />
        <g stroke="var(--blush-deep)" strokeWidth="14" strokeLinecap="round" opacity="0.9">
          {[60, 150, 240, 330, 420, 510, 600].map((x) => (
            <line key={`v${x}`} x1={x} y1="-20" x2={x - 120} y2="440" />
          ))}
          {[40, 130, 220, 310, 400].map((y) => (
            <line key={`h${y}`} x1="-20" y1={y} x2="660" y2={y + 60} />
          ))}
        </g>
        <path d="M-20 360 C 140 300, 300 250, 660 80" stroke="var(--plum)" strokeWidth="22" fill="none" strokeLinecap="round" />
        <text x="330" y="232" textAnchor="middle" fill="var(--paper)" fontFamily="var(--font-body)" fontWeight="700" fontSize="14" transform="rotate(-21 330 227)">
          Lindgren Ave
        </text>
        <rect x="360" y="44" width="120" height="66" rx="18" fill="var(--butter)" opacity="0.9" />
        <text x="420" y="84" textAnchor="middle" fill="var(--plum)" fontFamily="var(--font-display)" fontStyle="italic" fontSize="18">The park</text>
        <circle cx="128" cy="312" r="18" fill="var(--berry)" stroke="var(--plum)" strokeWidth="3" />
        <text x="128" y="318" textAnchor="middle" fill="var(--paper)" fontFamily="var(--font-body)" fontWeight="700" fontSize="16">L</text>
        <text x="152" y="352" fill="var(--plum)" fontFamily="var(--font-body)" fontWeight="600" fontSize="14">DeKalb Av</text>
        <path d="M150 300 Q 210 250 268 236" stroke="var(--plum)" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" fill="none" />
      </svg>
      <div className="absolute left-[44%] top-[40%] -translate-x-1/2 -translate-y-full">
        <span className="sticker flex -rotate-6 items-center gap-1.5 rounded-full bg-[var(--butter)] px-4 py-2 font-semibold">
          <MapPin size={18} weight="fill" aria-hidden="true" />
          {b.shortName}
        </span>
      </div>
      <figcaption className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--paper)]/95 p-3 pl-4">
        <span className="text-[15px] font-medium">{b.address}</span>
        <a href={href} target="_blank" rel="noreferrer" className="plume-focus inline-flex h-11 items-center rounded-full bg-[var(--plum)] px-5 text-[15px] font-semibold text-[var(--butter)]">
          Open in Maps
        </a>
      </figcaption>
    </figure>
  )
}
