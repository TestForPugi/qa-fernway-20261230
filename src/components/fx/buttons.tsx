// Buttons and link labels. Pure CSS motion (src/motion.css): no JavaScript cost, and reduced motion keeps them still.
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useAutoMotion } from "./motion"

type ShimmerButtonProps =
  | ({ href: string } & AnchorHTMLAttributes<HTMLAnchorElement>)
  | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>)

/**
 * The main call to action: the primary colour with a slow light sweeping across it and a soft inner highlight on top.
 * Renders an <a> when `href` is set, otherwise a <button>; every other prop is passed on. One per view. Reduced motion:
 * no sweep, the highlight stays. Phones: the same.
 */
export function ShimmerButton(props: ShimmerButtonProps) {
  useAutoMotion()
  const base = "fx-shimmer-btn relative inline-flex min-h-11 items-center justify-center gap-2 overflow-hidden rounded-full bg-primary px-7 py-3 text-sm font-medium text-primary-foreground transition-[transform,box-shadow] duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
  if (props.href !== undefined) {
    const { className, children, ...rest } = props
    return (
      <a {...rest} className={cn(base, className)}>
        <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
      </a>
    )
  }
  const { className, children, type, ...rest } = props
  return (
    <button {...rest} type={type ?? "button"} className={cn(base, className)}>
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </button>
  )
}

/**
 * A label that rolls up to a copy of itself when its link or button is hovered or focused. Put `fx-roll` on the parent
 * <a>/<button> and the text inside <RollText>. Reduced motion: the label only changes colour. Touch: plain label.
 */
export function RollText({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn("fx-roll-text", className)}>
      <span className="fx-roll-inner">
        <span>{children}</span>
        <span aria-hidden="true">{children}</span>
      </span>
    </span>
  )
}
