import { useState } from "react"
import { List, X } from "@phosphor-icons/react"
import { site, type FeatureId } from "../site.config"

const LINKS: { href: string; label: string; feature?: FeatureId }[] = [
  { href: "#services", label: "Menu", feature: "services" },
  { href: "#stylists", label: "Stylists", feature: "stylists" },
  { href: "#gallery", label: "Gallery", feature: "gallery" },
  { href: "#visit", label: "Visit" },
]

export function navLinks() {
  return LINKS.filter((l) => !l.feature || site.features[l.feature])
}

export function Header() {
  const [open, setOpen] = useState(false)
  const links = navLinks()
  return (
    <header className="sticky top-0 z-40 border-b-2 border-[var(--plum)] bg-[var(--blush)]/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between gap-4 px-5 md:px-10">
        <a href="#top" className="plume-display plume-focus text-[2.1rem] leading-none" aria-label={`${site.business.name}, back to top`}>
          {site.business.shortName}
        </a>
        <nav aria-label="Main" className="hidden items-center gap-8 text-[15px] font-medium md:flex">
          {links.map((l) => (
            <a key={l.href} href={l.href} className="fx-underline plume-focus">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {site.features.booking && (
            <a href="#booking" className="plume-focus inline-flex h-11 items-center rounded-full bg-[var(--plum)] px-5 text-[15px] font-semibold text-[var(--butter)] transition-transform hover:-translate-y-0.5">
              Book a chair
            </a>
          )}
          <button
            type="button"
            className="plume-focus grid h-11 w-11 place-items-center rounded-full border-2 border-[var(--plum)] md:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X size={20} weight="bold" /> : <List size={20} weight="bold" />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" aria-label="Main" className="border-t-2 border-[var(--plum)] bg-[var(--paper)] px-5 py-3 md:hidden">
          {links.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="plume-focus flex h-12 items-center text-lg font-medium">
              {l.label}
            </a>
          ))}
        </nav>
      )}
    </header>
  )
}
