// srcset for the photos in public/images: the widths img-variants.mjs wrote (src/img-widths.json).
// A template without the file gets no srcset (the original only).
const all = import.meta.glob("/src/img-widths.json", { eager: true, import: "default" }) as Record<string, Record<string, number[]>>
const widths: Record<string, number[]> = Object.values(all)[0] ?? {}

export function srcSet(src: string): string | undefined {
  const w = widths[src]
  if (!w || w.length < 2) return undefined
  const max = w[w.length - 1]
  return w.map((x) => `${x === max ? src : src.replace(/\.webp$/, `-${x}.webp`)} ${x}w`).join(", ")
}
