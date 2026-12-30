import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * A decorative rule. shadcn's canonical Separator wraps
 * @radix-ui/react-separator for its ARIA handling; this keeps the same API and
 * sets the role directly so the starter gains no dependency.
 */
const Separator = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & {
    orientation?: "horizontal" | "vertical"
    decorative?: boolean
  }
>(({ className, orientation = "horizontal", decorative = true, ...props }, ref) => (
  <div
    ref={ref}
    role={decorative ? "none" : "separator"}
    aria-orientation={decorative ? undefined : orientation}
    className={cn(
      "shrink-0 bg-border",
      orientation === "horizontal" ? "h-[1px] w-full" : "h-full w-[1px]",
      className,
    )}
    {...props}
  />
))
Separator.displayName = "Separator"

export { Separator }
