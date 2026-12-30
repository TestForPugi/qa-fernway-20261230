import * as React from "react"
import { ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * A select the starter actually ships.
 *
 * WHY IT IS NATIVE
 *
 * This component did not exist, and its absence had a visible cost: a lane
 * building a bill splitter found no `select`, wrote its own floating listbox,
 * and produced a dropdown that rendered ON TOP of the field below it.
 * Measured live 2026-09-07 — the tip percentage list covered "Number of
 * people".
 *
 * A hand-rolled listbox has to solve stacking, outside-click, focus return,
 * scroll containment and viewport flipping. The platform already solved all
 * five: a native `<select>` popup is drawn by the operating system, outside
 * the page, so it cannot overlap anything and cannot be clipped by an
 * `overflow: hidden` ancestor. It is also keyboard- and screen-reader-correct
 * for free, and works on touch without a single line of gesture code.
 *
 * The rest of this starter's primitives are hand-rolled on cva because they
 * are static; a select is not static, and the difference is exactly where
 * hand-rolling stops paying.
 *
 * Styled to match `Input` deliberately — same height, radius, border, focus
 * ring — so a form mixing the two lines up.
 */
const Select = React.forwardRef<HTMLSelectElement, React.ComponentProps<"select">>(
  ({ className, children, ...props }, ref) => (
    <div className="relative w-full">
      <select
        className={cn(
          "flex h-10 w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pr-9 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
        ref={ref}
        {...props}
      >
        {children}
      </select>
      {/* `appearance-none` removes the platform arrow, so draw one back. It is
          decorative and must never eat the click that opens the popup. */}
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  ),
)
Select.displayName = "Select"

export { Select }
