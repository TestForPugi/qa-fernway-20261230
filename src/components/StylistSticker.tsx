import type { Stylist } from "../site.config"

const SHAPES = [
  "M52 4c17 2 34 9 41 25s3 35-8 49-30 21-47 15S6 74 4 57 8 22 21 12 38 2 52 4Z",
  "M47 3c19-1 38 7 45 24s0 38-12 52-33 19-50 12S3 68 3 50 12 17 25 9s10-5 22-6Z",
  "M55 6c15 4 33 13 37 30s-4 34-17 46-31 16-46 10S7 72 4 55 9 19 24 10 41 2 55 6Z",
  "M50 2c18 0 37 9 43 26s-1 37-14 49-32 18-48 11S2 66 3 49 13 15 27 8s12-6 23-6Z",
]

/** A flat blob sticker with the stylist's initials: no portraits, so the page never shows a real face. */
export function StylistSticker({ person, index, size = 96 }: { person: Stylist; index: number; size?: number }) {
  const initials = person.name.replace(/\./g, "").split(" ").map((p) => p[0]).join("")
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className="shrink-0 drop-shadow-[3px_4px_0_var(--plum)]">
      <path d={SHAPES[index % SHAPES.length]} fill={person.sticker.bg} stroke="var(--plum)" strokeWidth="2.5" />
      <text x="50" y="60" textAnchor="middle" fontFamily="var(--font-display)" fontStyle="italic" fontWeight="700" fontSize="34" fill={person.sticker.fg}>
        {initials}
      </text>
    </svg>
  )
}
