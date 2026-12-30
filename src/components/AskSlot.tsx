// The «Ask us» launcher, kept off forms, prices and the first-screen CTAs on phones: below 1024px the button hides
// while any of the `avoid` blocks passes behind the bottom strip of the screen where it sits. Desktop: always there.
import { useEffect, useState } from "react"
import { AskLauncher } from "@/components/ask/AskLauncher"
import type { SiteFacts } from "@/lib/facts"

export function AskSlot({ facts, avoid }: { facts: SiteFacts; avoid: string[] }) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return
    const els = avoid.map((s) => document.querySelector(s)).filter((e): e is Element => !!e)
    if (!els.length) return
    const on = new Set<Element>()
    let io: IntersectionObserver | undefined
    const watch = () => {
      io?.disconnect()
      // The root shrinks to the bottom 96px of the viewport: the strip the button covers.
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) e.isIntersecting ? on.add(e.target) : on.delete(e.target)
          setHidden(on.size > 0)
        },
        { rootMargin: `-${Math.max(0, window.innerHeight - 96)}px 0px 0px 0px` },
      )
      els.forEach((el) => io!.observe(el))
    }
    watch()
    window.addEventListener("resize", watch)
    return () => {
      io?.disconnect()
      window.removeEventListener("resize", watch)
    }
  }, [avoid])
  return (
    <div className={hidden ? "ask-slot ask-slot-hidden" : "ask-slot"}>
      <AskLauncher facts={facts} />
    </div>
  )
}
