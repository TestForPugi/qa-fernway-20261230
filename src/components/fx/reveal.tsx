// Polish layer: entrances on scroll, once, from the motion tokens; under reduced motion the content is just there. Never wrap the hero headline
// or the hero photo (the largest paint must not wait for JavaScript); use KineticHeadline there.
// Variants: "blur" (comes into focus while it rises a little; the default on lively and bold sites), "rise" (the default on calm ones),
// "fade" and "scale".
// An entrance always ENDS fully visible: it starts when any part of the block enters the screen or when a fast scroll has
// already carried it past (useSeen), it is short (at most 0.6 s), and its end state is opacity 1, no offset, no blur.
import { createContext, useContext, useRef, type ReactNode } from "react"
import { LazyMotion, domAnimation, m } from "motion/react"
import { cn } from "@/lib/utils"
import { useMotionTokens, useSeen, type MotionTokens } from "./motion"
import { FxMissing, photoMark, useFxPhoto } from "./photo"

export type RevealVariant = "rise" | "fade" | "blur" | "scale"

const SHOWN = { opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }

function hiddenFor(t: MotionTokens, variant: RevealVariant | undefined) {
  const v = variant ?? (t.personality === "calm" ? "rise" : "blur")
  if (v === "fade") return { opacity: 0, y: 0, scale: 1, filter: "blur(0px)" }
  if (v === "scale") return { opacity: 0, y: t.distance * 0.25, scale: 0.96, filter: "blur(0px)" }
  if (v === "blur") return { opacity: 0, y: t.distance * 0.5, scale: 1, filter: "blur(8px)" }
  return { opacity: 0, y: t.distance, scale: 1, filter: "blur(0px)" }
}

/** One block enters when it scrolls into view. Reduced motion: the content is simply there. */
export function Reveal({ children, className, delay = 0, variant }: { children: ReactNode; className?: string; delay?: number; variant?: RevealVariant }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLDivElement>(null)
  const seen = useSeen(ref)
  if (t.reduced) return <div className={className}>{children}</div>
  return (
    <LazyMotion features={domAnimation}>
      <m.div
        ref={ref}
        className={className}
        initial={hiddenFor(t, variant)}
        animate={seen ? SHOWN : undefined}
        transition={{ duration: Math.min(0.6, t.base * 1.3), ease: t.ease, delay: Math.min(delay, 0.3) }}
      >
        {children}
      </m.div>
    </LazyMotion>
  )
}

const StaggerVariant = createContext<RevealVariant | undefined>(undefined)

/** Children enter one after another (the token stagger). Wrap each child in <StaggerItem>. */
export function Stagger({ children, className, variant }: { children: ReactNode; className?: string; variant?: RevealVariant }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLDivElement>(null)
  const seen = useSeen(ref)
  if (t.reduced) return <div className={className}>{children}</div>
  return (
    <LazyMotion features={domAnimation}>
      <StaggerVariant.Provider value={variant}>
        <m.div
          ref={ref}
          className={className}
          initial="hidden"
          animate={seen ? "shown" : "hidden"}
          // Long lists do not make the last item wait: the whole stagger stays short.
          variants={{ hidden: {}, shown: { transition: { staggerChildren: Math.min(t.stagger, 0.06) } } }}
        >
          {children}
        </m.div>
      </StaggerVariant.Provider>
    </LazyMotion>
  )
}

export function StaggerItem({ children, className, variant }: { children: ReactNode; className?: string; variant?: RevealVariant }) {
  const t = useMotionTokens()
  const inherited = useContext(StaggerVariant)
  if (t.reduced) return <div className={className}>{children}</div>
  return (
    <m.div className={className} variants={{ hidden: hiddenFor(t, variant ?? inherited), shown: { ...SHOWN, transition: { duration: Math.min(0.55, t.base * 1.2), ease: t.ease } } }}>
      {children}
    </m.div>
  )
}

/**
 * A photo uncovered by a clip-path wipe as it enters. Reduced motion: shown at once. Pass width/height to reserve its box.
 * `slot`: the Pugi slot of the photo; with no photo (or a file that fails) only the hidden marker is left.
 */
type ImageRevealProps = {
  src?: string
  slot?: string
  alt: string
  className?: string
  from?: "bottom" | "top" | "left" | "right"
  width?: number
  height?: number
}

export function ImageReveal(props: ImageRevealProps) {
  const photo = useFxPhoto(props.src)
  // The scene mounts with its photo, so its entrance watches a box that exists (a photo may come later).
  if (!photo.shown) return <FxMissing slot={props.slot} src={props.src} />
  return <ImageRevealScene {...props} failed={photo.failed} />
}

function ImageRevealScene({ src, slot, alt, className, from = "bottom", width, height, failed }: ImageRevealProps & { failed: () => void }) {
  const t = useMotionTokens()
  const ref = useRef<HTMLDivElement>(null)
  const seen = useSeen(ref)
  const hidden = from === "left" ? "inset(0 100% 0 0)" : from === "right" ? "inset(0 0 0 100%)" : from === "top" ? "inset(0 0 100% 0)" : "inset(100% 0 0 0)"
  return (
    <LazyMotion features={domAnimation}>
      <m.div
        ref={ref}
        className={cn("overflow-hidden", className)}
        initial={t.reduced ? false : { clipPath: hidden }}
        animate={seen || t.reduced ? { clipPath: "inset(0 0 0 0)" } : undefined}
        transition={{ duration: Math.min(0.9, t.slow), ease: t.easeInOut }}
      >
        {/* loading/decoding before src: React writes attributes in order and the download starts at src. */}
        <m.img
          loading="lazy"
          decoding="async"
          src={src}
          {...photoMark(slot)}
          onError={failed}
          alt={alt}
          width={width}
          height={height}
          className="h-full w-full object-cover"
          initial={t.reduced ? false : { scale: 1.12 }}
          animate={seen || t.reduced ? { scale: 1 } : undefined}
          transition={{ duration: Math.min(1.2, t.slow * 1.4), ease: t.ease }}
        />
      </m.div>
    </LazyMotion>
  )
}
