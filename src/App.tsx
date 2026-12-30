import { useEffect } from "react"
import "./brand.css"
import { Toaster } from "@/components/fx"
import { site } from "./site.config"
import { paletteVars } from "./lib/palette"
import { useVisit } from "./features/visit"
import { Header } from "./components/Header"
import { Hero } from "./components/Hero"
import { ServicesMenu } from "./features/ServicesMenu"
import { Booking } from "./features/Booking"
import { Stylists } from "./features/Stylists"
import { Gallery } from "./features/Gallery"
import { Voices } from "./components/Voices"
import { Visit } from "./components/Visit"
import { Footer } from "./components/Footer"
import { VisitBar } from "./features/VisitBar"
import { AskSlot } from "./components/AskSlot"
import facts from "./facts"

const vars = paletteVars(site.palette)
/** Where the «Ask us» button must not sit on a phone: the hero CTAs, the price menu and the booking form. */
const ASK_AVOID = ["#top", "#services", "#booking"]

export default function App({ today }: { today?: Date }) {
  const visit = useVisit()
  useEffect(() => {
    for (const [k, v] of Object.entries(vars)) document.documentElement.style.setProperty(k, String(v))
  }, [])
  const f = site.features
  return (
    <div style={vars} className="min-h-screen bg-[var(--blush)] text-[var(--plum)]">
      <Header />
      <main id="main" tabIndex={-1}>
        <Hero />
        {f.services && <ServicesMenu visit={visit} />}
        {f.booking && <Booking visit={visit} today={today} />}
        {f.stylists && <Stylists visit={visit} />}
        {f.gallery && <Gallery />}
        <Voices />
        <Visit />
      </main>
      <Footer />
      {f.booking && <VisitBar visit={visit} />}
      <Toaster />
      {f.assistant && <AskSlot facts={facts} avoid={ASK_AVOID} />}
    </div>
  )
}
