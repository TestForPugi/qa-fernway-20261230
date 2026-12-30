import * as React from "react"

import { cn } from "@/lib/utils"

/**
 * A plain `<label>`. shadcn's canonical Label wraps @radix-ui/react-label; the
 * only thing that adds over the native element is click-forwarding for custom
 * controls, and every control in this starter is a native one. Keeping it
 * dependency-free means the starter's baked dependency closure does not grow.
 * Pull the Radix version through the shadcn registry MCP if a custom control
 * ever needs it.
 */
const Label = React.forwardRef<HTMLLabelElement, React.ComponentProps<"label">>(
  ({ className, ...props }, ref) => (
    <label
      ref={ref}
      className={cn(
        "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
        className,
      )}
      {...props}
    />
  ),
)
Label.displayName = "Label"

export { Label }
