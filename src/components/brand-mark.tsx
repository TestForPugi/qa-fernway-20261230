import { isMarkOnly, type Brand } from "@/lib/brand"
import { cn } from "@/lib/utils"

/**
 * The logo slot. Shows brand.logo when there is one (height from --logo-h, width from its aspect ratio),
 * otherwise the name as a wordmark in the display font. A mark-only logo (a symbol with no name in it: `markOnly`,
 * or square-ish by its size) gets the name set beside it in the display font. Never a letter tile next to the name.
 */
export function BrandMark({ brand, className, wordmarkClassName }: { brand: Pick<Brand, "name" | "logo">; className?: string; wordmarkClassName?: string }) {
  const logo = brand.logo
  if (logo?.src) {
    const mark = isMarkOnly(logo)
    const img = (
      <img
        src={logo.src}
        alt={mark ? "" : (logo.alt ?? brand.name)}
        width={logo.width}
        height={logo.height}
        data-brand-logo
        // A badge holds the name inside: shown larger so that name reads (1.7 x the header's logo height).
        className={cn(logo.badge ? "block h-[calc(var(--logo-h,2.25rem)*1.7)] w-auto max-w-[8rem] shrink-0 object-contain" : "block h-[var(--logo-h,2.25rem)] w-auto max-w-[12rem] shrink-0 object-contain", mark ? undefined : className)}
        decoding="async"
      />
    )
    if (!mark) return img
    return (
      <span data-brand-lockup className={cn("inline-flex min-w-0 items-center gap-[0.5em]", className)}>
        {img}
        <span data-brand-wordmark className={cn("truncate font-display leading-none", wordmarkClassName)}>
          {brand.name}
        </span>
      </span>
    )
  }
  return (
    <span data-brand-wordmark className={cn("font-display leading-none", wordmarkClassName, className)}>
      {brand.name}
    </span>
  )
}
