import { act, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, expect, test } from "vitest"
import { ImageReveal } from "./reveal"
import { ParallaxImage } from "./scroll-fx"
import { ZoomHero } from "./scroll"

// React writes an element's attributes in the order of its props, and the browser starts downloading an <img> the
// moment `src` is set: `loading="lazy"` (and decoding, fetchpriority, srcset, sizes) written after it come too late.
// The kit's photographs put them first.
let host: HTMLDivElement | undefined
afterEach(async () => {
  host?.remove()
  host = undefined
  // Let the photo check's MutationObserver see the removal while the test document is still there.
  await new Promise((r) => setTimeout(r, 0))
})

async function imgOf(node: ReactNode): Promise<string> {
  host = document.createElement("div")
  document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => root.render(node))
  const img = host.querySelector("img")
  expect(img).not.toBeNull()
  const html = img!.outerHTML
  await act(async () => root.unmount())
  host.remove()
  await new Promise((r) => setTimeout(r, 0))
  return html
}

const before = (html: string, a: string, b: string) => {
  expect(html.indexOf(` ${a}=`), `${a} in ${html}`).toBeGreaterThan(-1)
  expect(html.indexOf(` ${a}=`), `${a} before ${b} in ${html}`).toBeLessThan(html.indexOf(` ${b}=`))
}

test("ImageReveal and ParallaxImage set loading and decoding before src", async () => {
  for (const html of [
    await imgOf(<ImageReveal src="/images/a.webp" alt="A" width={800} height={600} />),
    await imgOf(<ParallaxImage src="/images/a.webp" alt="A" width={800} height={600} />),
  ]) {
    before(html, "loading", "src")
    before(html, "decoding", "src")
    expect(html).toContain('loading="lazy"')
  }
})

test("ZoomHero loads its photo first: eager, high priority, sized, with loading and priority before src", async () => {
  const html = await imgOf(<ZoomHero src="/images/a.webp" alt="A" />)
  before(html, "loading", "src")
  before(html, "fetchpriority", "src")
  expect(html).toContain('loading="eager"')
  expect(html).toContain('fetchpriority="high"')
  expect(html).toContain('width="1536"')
  expect(html).toContain('height="1024"')
})
