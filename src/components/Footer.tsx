import { site } from "../site.config"
import { navLinks } from "./Header"

export function Footer() {
  return (
    <footer className="overflow-hidden bg-[var(--plum)] text-[var(--paper)]">
      <div className="mx-auto max-w-[1360px] px-5 pt-14 md:px-10">
        <div className="flex flex-col justify-between gap-8 md:flex-row">
          <p className="max-w-sm text-lg">{site.business.tagline}. {site.business.address}.</p>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-2">
            {navLinks().map((l) => (
              <a key={l.href} href={l.href} className="fx-underline plume-focus">{l.label}</a>
            ))}
            <a href={`https://instagram.com/${site.business.instagram.slice(1)}`} className="fx-underline plume-focus">{site.business.instagram}</a>
          </nav>
        </div>
        <p className="mt-8 text-sm opacity-80">
          © {new Date().getFullYear()} {site.business.name}, {site.business.city}
        </p>
        <p aria-hidden="true" className="plume-display -mb-[0.2em] mt-6 select-none text-[clamp(7rem,30vw,28rem)] leading-none text-[var(--butter)]">
          {site.business.shortName}
        </p>
      </div>
    </footer>
  )
}
