// Polish: pages (hash routes or views) cross-fade with a small rise when the key changes.
// Reduced motion: a plain swap.
import type { ReactNode } from "react"
import { AnimatePresence, LazyMotion, domAnimation, m } from "motion/react"
import { useMotionTokens } from "./motion"

export function PageTransition({ routeKey, children, className }: { routeKey: string; children: ReactNode; className?: string }) {
  const t = useMotionTokens()
  if (t.reduced) return <div className={className}>{children}</div>
  return (
    <LazyMotion features={domAnimation}>
      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={routeKey}
          className={className}
          initial={{ opacity: 0, y: t.distance / 2 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -t.distance / 3 }}
          transition={{ duration: t.base * 0.8, ease: t.ease }}
        >
          {children}
        </m.div>
      </AnimatePresence>
    </LazyMotion>
  )
}
