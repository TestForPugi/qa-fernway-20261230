// Signature for a product or app page: the product's real screen in a browser or phone frame that
// rises and tilts back as the page scrolls, with an optional second card floating in front.
// Put real UI or a real screenshot inside (never a grey placeholder). Reduced motion: flat and still.
import { useRef, type ReactNode } from "react"
import { LazyMotion, domAnimation, m, useScroll, useTransform } from "motion/react"
import { cn } from "@/lib/utils"
import { useMotionTokens } from "./motion"

export function ProductMock({
  children,
  floating,
  frame = "browser",
  url,
  className,
}: {
  /** The product's screen: real components or an <img> of a real screenshot. */
  children: ReactNode
  /** A small card that floats in front (a notification, a stat, a chat bubble). */
  floating?: ReactNode
  frame?: "browser" | "phone"
  /** Shown in the browser bar. */
  url?: string
  className?: string
}) {
  const t = useMotionTokens()
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center center"] })
  const rotateX = useTransform(scrollYProgress, [0, 1], [t.reduced ? 0 : Math.max(6, t.tilt * 2), 0])
  const y = useTransform(scrollYProgress, [0, 1], [t.reduced ? 0 : t.distance * 2, 0])
  const floatY = useTransform(scrollYProgress, [0, 1], [t.reduced ? 0 : t.distance * 3, -t.distance / 2])
  const phone = frame === "phone"
  return (
    <LazyMotion features={domAnimation}>
      <div ref={ref} className={cn("relative mx-auto", phone ? "w-[min(320px,80vw)]" : "w-full max-w-5xl", className)} style={{ perspective: 1400 }}>
        <m.div
          className={cn("overflow-hidden border border-border bg-card shadow-2xl will-change-transform", phone ? "rounded-[2.2rem] p-2" : "rounded-xl")}
          style={{ rotateX, y, transformOrigin: "50% 100%" }}
        >
          {phone ? (
            <div className="overflow-hidden rounded-[1.8rem]">{children}</div>
          ) : (
            <>
              <div className="flex items-center gap-2 border-b border-border bg-muted/60 px-4 py-2.5" aria-hidden="true">
                <span className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
                <span className="h-2.5 w-2.5 rounded-full bg-foreground/15" />
                {url ? <span className="ml-3 truncate rounded-md bg-background px-3 py-0.5 text-xs text-muted-foreground">{url}</span> : null}
              </div>
              <div>{children}</div>
            </>
          )}
        </m.div>
        {floating ? (
          <m.div className="absolute -bottom-6 right-4 w-[min(260px,60%)] will-change-transform md:-right-8" style={{ y: floatY }}>
            {floating}
          </m.div>
        ) : null}
      </div>
    </LazyMotion>
  )
}
