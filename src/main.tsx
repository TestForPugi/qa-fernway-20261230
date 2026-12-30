import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App"
import { SiteStates } from "./components/site-states"
import "./globals.css"
import { wireSkipLink } from "./lib/skip-link"
import { bootLogoState } from "./lib/brand"
import { wireBrandPreview, type BrandMap } from "./lib/brand-preview"
import "./theme.css"
import "./motion.css"
import "./design/tokens.css"

wireSkipLink()
bootLogoState()

// Templates built before the brand slot get `src/brand-map.json` from assemble.mjs: `?brand=` previews recolour,
// rename and re-logo them with no build (lib/brand-preview.ts). Templates with the slot handle it in useBrand.
const brandMaps = import.meta.glob<BrandMap>("./brand-map.json", { eager: true, import: "default" })
const brandMap = Object.values(brandMaps)[0]
if (brandMap) wireBrandPreview(brandMap)

const root = document.getElementById("root")!
const app = (
  <React.StrictMode>
    <SiteStates>
      <App />
    </SiteStates>
  </React.StrictMode>
)
// The prerendered HTML (prerender.mjs) is for crawlers and the first paint; React renders fresh over it.
// hydrateRoot was tried 08.12: no mobile gain (dates, motion and lazy parts differ from the snapshot, so React
// re-renders anyway) and it added layout shift on desktop (CLS 0.09-0.22). createRoot stays.
// On a prerendered site this file is started by a small boot module after the snapshot has painted (vite-perf.ts
// bootAfterPaint, 12.12): React's equal-size <img> then makes no new largest paint, and the phone's LCP stops waiting for it.
ReactDOM.createRoot(root).render(app)
