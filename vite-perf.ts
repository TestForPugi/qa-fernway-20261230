/**
 * Speed for the published site, at build time only (`apply: "build"`).
 *
 * 1. FONTS FROM THE SITE ITSELF. The faces are linked from Google Fonts in
 *    `index.html` (that is what the dev preview uses). On `vite build` this
 *    plugin downloads the stylesheet and its woff2 files into
 *    `dist/assets/fonts/`, swaps the three `<link data-pugi-font>` tags for an
 *    inline `@font-face` block (`font-display: swap`, Google's own
 *    per-script `unicode-range` subsets, so a browser fetches only the
 *    alphabets the page uses) and preloads the body face. No render-blocking
 *    stylesheet from another host, no extra connection on a phone, and no
 *    visitor address sent to a third party. If the download fails (no
 *    network in the build), the link stays as it was and the build goes on.
 * 2. THE FIRST PHOTO STARTS AT ONCE. When the page shows the hero photo with
 *    `<Photo slot="hero" priority />` (`src/components/photo.tsx`), its file is
 *    preloaded from `<head>` with `fetchpriority="high"`, so it downloads
 *    beside the script instead of after it: the largest paint on a phone.
 *
 * 3. THE 404. A site with no path router (one page, or `#/` routes) has one
 *    address, "/": `__PUGI_PATH_ROUTER__` tells `src/components/site-states.tsx`
 *    so, and any other path shows the site's own branded 404 instead of the
 *    home page under a wrong address. A site that imports a path router keeps
 *    answering its own routes.
 *
 * 4. SEVERAL LANGUAGES. When `src/i18n.ts` declares `LANGUAGES` ("en", "pt"…),
 *    every language but the first gets its own `dist/<lang>/index.html` with
 *    `<html lang>`, its own canonical and (with `siteUrl` in `src/seo.json`)
 *    `hreflang` links, so each address is a page of its own for search
 *    engines; `__PUGI_LANGS__` tells the 404 guard those addresses exist.
 *    `meta.title` / `meta.description` in `messages` become each page's
 *    `<title>`, description and their Open Graph copies; `og:locale` is the
 *    full locale ("uk_UA", "en_GB" for a business in GB) with
 *    `og:locale:alternate` for the other languages. prerender.mjs fills each
 *    page's `#root` in its own language.
 *
 * 5. THE SNAPSHOT PAINTS FIRST. The app script is preloaded and started by a
 *    small module once the prerendered page (prerender.mjs) is on screen
 *    (`bootAfterPaint`), so the phone's largest paint never waits for it.
 *
 * Keep the plugin in `vite.config.ts`; Pugi's speed check expects it.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs"
import { createHash } from "node:crypto"
import path from "node:path"
import { pathToFileURL } from "node:url"
import type { Plugin, ResolvedConfig } from "vite"
import { ogLocale, siteCountry } from "./vite-seo"

const LINK_TAG = /<link\b[^>]*>/gi
const LINK_HREF = /\bhref\s*=\s*(["'])(.*?)\1/i
const STYLESHEET = /\brel\s*=\s*(["'])stylesheet\1/i
/** A current browser's agent: Google answers it with woff2 and per-script subsets. */
const MODERN_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
const FETCH_MS = 10_000
/** The alphabet a page language needs first: its face file is the one preloaded. */
const SCRIPT_FOR_LANG: Record<string, string> = {
  ru: "cyrillic", uk: "cyrillic", be: "cyrillic", bg: "cyrillic", sr: "cyrillic", mk: "cyrillic", kk: "cyrillic",
  el: "greek", vi: "vietnamese", he: "hebrew", ar: "arabic",
}

const decodeHtml = (s: string) => s.replace(/&amp;/g, "&")

/** One request, body included, under one deadline: a stalled body aborts too and the link stays. */
async function fetchBody<T>(url: string, read: (res: Response) => Promise<T>, init: RequestInit = {}): Promise<T> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), FETCH_MS)
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal })
    if (!res.ok) throw new Error(`${new URL(url).hostname} answered ${res.status}`)
    return await read(res)
  } finally {
    clearTimeout(timer)
  }
}

/** Text for an HTML attribute value. */
const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

interface FaceBlock { subset: string; family: string; weight: string; css: string; url: string }

/** Google's css2 answer, one block per (family, weight, subset): `/* latin *\/ @font-face {…}`. */
export function parseGoogleFontCss(css: string): FaceBlock[] {
  const blocks: FaceBlock[] = []
  const re = /\/\*\s*([a-z0-9-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g
  for (let m = re.exec(css); m; m = re.exec(css)) {
    const body = m[2]!
    const url = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+\.woff2)\)/.exec(body)?.[1]
    if (!url) continue
    const family = /font-family:\s*'([^']+)'/.exec(body)?.[1] ?? ""
    const weight = /font-weight:\s*(\d+)/.exec(body)?.[1] ?? "400"
    blocks.push({ subset: m[1]!, family, weight, css: body, url })
  }
  return blocks
}

/** The body face's family: `--font-body` in `src/theme.css`, first quoted name. */
function bodyFamily(root: string): string | undefined {
  try {
    const css = readFileSync(path.join(root, "src", "theme.css"), "utf8")
    return /--font-body:\s*"([^"]+)"/.exec(css)?.[1]
  } catch {
    return undefined
  }
}

/** The display face (hero H1): `--font-display` in brand.css or theme.css. Preloaded too, so the H1 (often the LCP) paints on time. */
function displayFamily(root: string): string | undefined {
  for (const file of ["brand.css", "theme.css"]) {
    try {
      const css = readFileSync(path.join(root, "src", file), "utf8")
      const name = /--font-display:\s*"([^"]+)"/.exec(css)?.[1]
      if (name) return name
    } catch {
      // try the next file
    }
  }
  return undefined
}

/**
 * The weight the hero H1 is set in, when `src/brand.css` says so plainly: a `--font-display-weight` token, else the
 * first rule for an h1 selector (`h1`, `.xx-h1`) that sets `font-weight`. Undefined otherwise (Tailwind classes).
 */
export function displayWeight(css: string): string | undefined {
  css = css.replace(/\/\*[\s\S]*?\*\//g, "")
  const token = /--font-display-weight:\s*(\d{3})\b/.exec(css)?.[1]
  if (token) return token
  for (const m of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    if (!/(?:^|[\s,>+~.#-])h1(?![\w-])/.test(m[1]!)) continue
    const weight = /(?:^|[;\s])font-weight:\s*(\d{3})\b/.exec(m[2]!)?.[1]
    if (weight) return weight
  }
  return undefined
}

/** The hero H1's font style when brand.css says so plainly: `--font-display-style: italic`. Upright otherwise. */
function brandDisplayItalic(root: string): boolean {
  try {
    return /--font-display-style:\s*italic\b/.test(readFileSync(path.join(root, "src", "brand.css"), "utf8"))
  } catch {
    return false
  }
}

function brandDisplayWeight(root: string): string | undefined {
  try {
    return displayWeight(readFileSync(path.join(root, "src", "brand.css"), "utf8"))
  } catch {
    return undefined
  }
}

async function selfHostFonts(html: string, outDir: string, root: string, base: string): Promise<string> {
  const links = [...html.matchAll(LINK_TAG)].flatMap((match) => {
    const href = LINK_HREF.exec(match[0])?.[2]
    return href && STYLESHEET.test(match[0]) && /^https:\/\/fonts\.googleapis\.com\/css2?\?/i.test(href)
      ? [{ tag: match[0], href: decodeHtml(href) }]
      : []
  })
  if (!links.length) return html
  const sheets = await Promise.all(links.map(async (link) => {
    const css = await fetchBody(link.href, (res) => res.text(), { headers: { "user-agent": MODERN_UA } })
    const faces = parseGoogleFontCss(css)
    if (!faces.length) throw new Error("font stylesheet had no woff2 faces")
    return faces
  }))
  const blocks = sheets.flat()
  const dir = path.join(outDir, "assets", "fonts")
  mkdirSync(dir, { recursive: true })
  const local = new Map<string, string>()
  await Promise.all(
    [...new Set(blocks.map((b) => b.url))].map(async (url) => {
      const bytes = Buffer.from(await fetchBody(url, (r) => r.arrayBuffer()))
      const name = `${createHash("sha256").update(bytes).digest("hex").slice(0, 16)}.woff2`
      writeFileSync(path.join(dir, name), bytes)
      local.set(url, `${base}assets/fonts/${name}`)
    }),
  )
  const css = blocks
    .map((b) => b.css.replace(b.url, local.get(b.url)!).replace(/font-display:\s*\w+;?/, "").replace(/\{/, "{font-display:swap;"))
    .join("")
    .replace(/\s+/g, " ")
  const lang = /<html[^>]*\blang="([a-zA-Z-]+)"/.exec(html)?.[1]?.slice(0, 2).toLowerCase() ?? "en"
  const script = SCRIPT_FOR_LANG[lang] ?? "latin"
  const family = bodyFamily(root)
  // Preload upright faces only: an italic block of the same family must never stand in for the H1's face.
  const upright = blocks.filter((b) => !/font-style:\s*italic/.test(b.css))
  const pool = upright.length ? upright : blocks
  const first =
    pool.find((b) => b.family === family && b.weight === "400" && b.subset === script) ??
    pool.find((b) => b.family === family && b.subset === script) ??
    pool.find((b) => b.subset === script)
  const display = displayFamily(root)
  const h1Weight = brandDisplayWeight(root)
  // The H1's own style: an italic hero (declared with --font-display-style) preloads its italic face.
  const italics = blocks.filter((b) => /font-style:\s*italic/.test(b.css))
  const hpool = brandDisplayItalic(root) && italics.length ? italics : pool
  const heading =
    display && display !== family
      ? hpool.find((b) => b.family === display && b.weight === h1Weight && b.subset === script) ??
        hpool.find((b) => b.family === display && b.weight === "700" && b.subset === script) ??
        hpool.find((b) => b.family === display && b.weight === "400" && b.subset === script) ??
        hpool.find((b) => b.family === display && b.subset === script)
      : undefined
  const preload = [first, heading && heading.url !== first?.url ? heading : undefined]
    .filter((b): b is NonNullable<typeof b> => Boolean(b))
    .map((b) => `<link rel="preload" href="${local.get(b.url)}" as="font" type="font/woff2" crossorigin data-pugi-font-local />`)
    .join("")
  for (const link of links) html = html.split(link.tag).join("")
  html = html.replace(LINK_TAG, (tag) => {
    const href = LINK_HREF.exec(tag)?.[2]
    return /\brel\s*=\s*(["'])preconnect\1/i.test(tag) && /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/?$/i.test(href ?? "") ? "" : tag
  })
  return html.replace("</head>", `    ${preload}<style data-pugi-font-local>${css}</style>\n  </head>`)
}

function hasGoogleFontStylesheet(html: string): boolean {
  return [...html.matchAll(LINK_TAG)].some((match) => {
    const tag = match[0]
    const href = LINK_HREF.exec(tag)?.[2]
    return href && STYLESHEET.test(tag) && /^https:\/\/fonts\.googleapis\.com\/css2?\?/i.test(href)
  })
}

/** Every source file under `src/`, for the hero check. */
function sources(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name)
    if (statSync(p).isDirectory()) sources(p, out)
    else if (/\.(tsx|jsx|ts|js)$/.test(name) && !/\.(test|spec)\./.test(name) && !name.endsWith(".d.ts")) out.push(p)
  }
  return out
}

const HERO_PHOTO = /<(?:Photo|PhotoFrame)\b(?=[^>]*\bslot=["']hero["'])(?=[^>]*\b(?:priority|eager)(?:\s*=\s*\{\s*true\s*\}|(?!\s*=)(?=\s|\/|>)))[^>]*>/s
const DESIGN_HERO = /<(?:Photo|PhotoFrame)\b(?=[^>]*\bslot=["']hero["'])[^>]*>/s
const DESIGN_PHOTO_IMPORT = /import\s*\{[^}]*\b(?:Photo|PhotoFrame)\b[^}]*\}\s*from\s*["'][^"']*\/lib\/Photo["']/s

function heroTag(code: string): string | undefined {
  return HERO_PHOTO.exec(code)?.[0] ?? (DESIGN_PHOTO_IMPORT.test(code) ? DESIGN_HERO.exec(code)?.[0] : undefined)
}

/** The page puts the hero photo first (`<Photo slot="hero" priority`), so it is worth preloading. */
export function pageShowsHeroFirst(code: string): boolean {
  return !!heroTag(code)
}

/**
 * The `sizes` the hero's <Photo> renders with, so the preload picks the same
 * file: its literal `sizes="…"`, or the component's own default for a priority
 * photo ("100vw"). Undefined when it is an expression nobody can read here.
 */
export function heroSizes(code: string): string | undefined {
  const tag = heroTag(code)
  if (!tag) return undefined
  if (!/\bsizes=/.test(tag)) return "100vw"
  return /\bsizes=(?:"([^"{}]+)"|'([^'{}]+)'|\{\s*"([^"{}]+)"\s*\})/.exec(tag)?.slice(1).find(Boolean)
}

interface StoredSlot { src?: string; source?: string; width?: unknown; variants?: Array<{ src?: unknown; width?: unknown }> }

const SAFE_SRC = /^\/[A-Za-z0-9._~\/-]+$/
const isWidth = (w: unknown): w is number => typeof w === "number" && Number.isInteger(w) && w > 0 && w <= 10_000

function heroPreload(root: string): string {
  const page = sources(path.join(root, "src")).map((f) => readFileSync(f, "utf8")).find(pageShowsHeroFirst)
  if (!page) return ""
  let hero: StoredSlot | undefined
  try {
    hero = (JSON.parse(readFileSync(path.join(root, "src", "pugi-images.json"), "utf8")) as { slots?: Record<string, StoredSlot> }).slots?.hero
  } catch {
    return ""
  }
  if (typeof hero?.src !== "string" || hero.source === "placeholder" || !SAFE_SRC.test(hero.src)) return ""
  const copies = (Array.isArray(hero.variants) ? hero.variants : []).flatMap((v) =>
    v && typeof v.src === "string" && SAFE_SRC.test(v.src) && isWidth(v.width) ? [{ src: v.src, width: v.width }] : [],
  )
  // The same list `photo()` gives the <img>: the copies, then the original at its own width.
  const variants = copies.length && isWidth(hero.width) ? [...copies, { src: hero.src, width: hero.width }] : copies
  if (!variants.length) return `<link rel="preload" as="image" href="${attr(hero.src)}" fetchpriority="high" data-pugi-hero />`
  // With copies the browser picks by `sizes`: preload only when it is the one the <img> uses, else a wrong file loads twice.
  const sizes = heroSizes(page)
  if (!sizes) return ""
  const srcset = variants.map((v) => `${v.src} ${v.width}w`).join(", ")
  return `<link rel="preload" as="image" href="${attr(hero.src)}" imagesrcset="${attr(srcset)}" imagesizes="${attr(sizes)}" fetchpriority="high" data-pugi-hero />`
}

/**
 * The app's entry script starts after the prerendered page (prerender.mjs) has painted: `<script type="module"
 * src=…/index-….js>` becomes a tiny same-origin module (CSP: script-src 'self') that imports the app once the
 * snapshot's hero photo has loaded and the next frame is on screen (at the latest 2.5 s in). On a phone the ~130 KB
 * app then no longer shares the line with the hero photo, fonts and CSS, and the first and largest paints stop
 * waiting for it (12.12, Lighthouse mobile, electrician-local: FCP 1.7 -> 0.9 s, LCP 3.1 -> 2.5 s). The snapshot's
 * buttons answer once the app runs, as before. A page whose #root is empty starts at once. Only for sites (`src/facts.ts`, the
 * ones prerendered); apps keep the plain tag. Untouched when the entry tag is not the one Vite writes.
 */
export function bootAfterPaint(html: string, outDir: string): string {
  const tags = [...html.matchAll(/<script type="module" crossorigin src="([^"]*\/assets\/(index-[A-Za-z0-9_-]+\.js))"><\/script>/g)]
  if (tags.length !== 1) return html
  const [tag, src, file] = tags[0]!
  // Wait for: a largest-paint entry (the first screen is on it), the hero photo decoded, then two frames so the
  // snapshot's photo is painted before React swaps in its own <img> (an equal-size swap is no new largest paint).
  const code = [
    `// The prerendered page paints first, then the app starts (vite-perf.ts bootAfterPaint).`,
    `let started = false`,
    `const start = () => { if (!started) { started = true; import("./${file}") } }`,
    `const root = document.getElementById("root")`,
    `if (!root || !root.firstElementChild || document.hidden) start()`,
    `else {`,
    `  const hero = root.querySelector('img[fetchpriority="high"]')`,
    `  const painted = new Promise((done) => {`,
    `    if (!PerformanceObserver.supportedEntryTypes?.includes("largest-contentful-paint")) return done()`,
    `    new PerformanceObserver((list, o) => { if (list.getEntries().length) { o.disconnect(); done() } }).observe({ type: "largest-contentful-paint", buffered: true })`,
    `  })`,
    `  const decoded = hero ? hero.decode().catch(() => {}) : null`,
    `  Promise.all([painted, decoded]).then(() => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(start, 0))))`,
    `  setTimeout(start, 2500)`,
    `}`,
    ``,
  ].join("\n")
  const name = `boot-${createHash("sha256").update(code).digest("hex").slice(0, 8)}.js`
  writeFileSync(path.join(outDir, "assets", name), code)
  const bootSrc = src!.slice(0, -file!.length) + name
  return html.replace(tag!, () => `<script type="module" crossorigin src="${bootSrc}"></script>`)
}

const ROUTER_IMPORT = /(?:from\s+|import\s*\(\s*)["'](?:react-router|react-router-dom|wouter|@tanstack\/react-router)(?:\/[^"']*)?["']/
const HASH_ROUTER = /\b(?:HashRouter|createHashRouter|useHashLocation|createHashHistory)\b/
const PATH_ROUTER = /\b(?:BrowserRouter|createBrowserRouter|MemoryRouter|createMemoryRouter|createRootRoute|createRouter)\b/

/**
 * The page code may answer more than one path, so the 404 guard stays off: a
 * path router (imported or loaded later), the History API pushing addresses,
 * code that reads \`location.pathname\`, or a link to an inner path
 * (\`href="/about"\`; not \`/#/…\`, not a file, not the build's own \`/privacy/\` or
 * \`/cookies/\` page). A hash router alone, or a
 * \`replaceState\` that only tidies the address, keeps the guard on.
 */
export function usesPathRouter(code: string, languages: readonly string[] = []): boolean {
  if (ROUTER_IMPORT.test(code) && (PATH_ROUTER.test(code) || !HASH_ROUTER.test(code))) return true
  if (/\bhistory\.pushState\b|\bnavigation\.navigate\b/.test(code)) return true
  if (/\blocation\.pathname\b/.test(code)) return true
  const inner = /\bhref=\{?["'`]\/(?!#|\/)(?!(?:privacy|cookies)\/?["'`])(?![^"'`]*\.[a-z0-9]{2,5}["'`])([^"'`\s]+)["'`]/gi
  for (let m = inner.exec(code); m; m = inner.exec(code)) {
    // A language's own home ("/pt/") is not a route of the page.
    if (!languages.includes(m[1]!.replace(/\/$/, "").toLowerCase())) return true
  }
  return false
}

/** `LANGUAGES` in `src/i18n.ts`: `export const LANGUAGES = ["en", "pt"] as const`. Empty when absent or one. */
export function siteLanguages(root: string): string[] {
  let code = ""
  try {
    code = readFileSync(path.join(root, "src", "i18n.ts"), "utf8")
  } catch {
    return []
  }
  const list = /\bLANGUAGES\s*(?::[^=]+)?=\s*\[([^\]]*)\]/.exec(code)?.[1] ?? ""
  const langs = [...list.matchAll(/["']([A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})?)["']/g)].map((m) => m[1]!.toLowerCase())
  const unique = [...new Set(langs)]
  return unique.length >= 2 ? unique : []
}

const attrText = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")

function readSeo(root: string): { siteUrl?: unknown; jsonLd?: Record<string, unknown> } {
  try {
    return JSON.parse(readFileSync(path.join(root, "src", "seo.json"), "utf8")) as { siteUrl?: unknown; jsonLd?: Record<string, unknown> }
  } catch {
    return {}
  }
}

/** The site's address, as vite-seo.ts reads it: `PUGI_SITE_URL` at build, else `siteUrl` in `src/seo.json`; absolute, no trailing slash. */
function siteUrl(root: string): string | undefined {
  const url = process.env.PUGI_SITE_URL || readSeo(root).siteUrl
  if (typeof url !== "string" || !/^https?:\/\/[^\s"<>]+$/.test(url)) return undefined
  return url.replace(/\/+$/, "")
}

/** A language page's own title and description: `meta.title` and `meta.description` in `src/i18n.ts` `messages`. */
export interface LanguageMeta {
  title?: string
  description?: string
}

/**
 * `meta.title` / `meta.description` per language from `messages` in `src/i18n.ts`, read as `t()` reads them: the
 * language's own string, else the default language's. Undefined when the file has no such keys or cannot load.
 */
async function languageMeta(root: string, languages: readonly string[]): Promise<Record<string, LanguageMeta> | undefined> {
  const entry = path.join(root, "src", "i18n.ts")
  if (languages.length < 2 || !existsSync(entry)) return undefined
  if (!/["']meta\.(?:title|description)["']/.test(readFileSync(entry, "utf8"))) return undefined
  const { build } = await import("esbuild")
  const outfile = path.join(root, ".pugi", `i18n-${process.pid}-${Date.now()}.mjs`)
  mkdirSync(path.dirname(outfile), { recursive: true })
  try {
    await build({
      entryPoints: [entry],
      bundle: true,
      format: "esm",
      platform: "node",
      outfile,
      logLevel: "silent",
      tsconfig: path.join(root, "tsconfig.json"),
      // `src/lib/i18n.ts` reads the Vite base; outside Vite there is none.
      define: { "import.meta.env": "{}" },
      external: ["react", "react-dom", "motion", "motion/*"],
    })
    const mod = (await import(`${pathToFileURL(outfile).href}`)) as { messages?: unknown }
    const messages = mod.messages as Record<string, Record<string, unknown> | undefined> | undefined
    if (!messages || typeof messages !== "object") return undefined
    const t = (lang: string, key: string) => {
      const own = messages[lang]?.[key]
      const first = messages[languages[0]!]?.[key]
      const value = typeof own === "string" && own.trim() ? own : typeof first === "string" ? first : ""
      return value.trim() || undefined
    }
    return Object.fromEntries(languages.map((l) => [l, { title: t(l, "meta.title"), description: t(l, "meta.description") }]))
  } finally {
    rmSync(outfile, { force: true })
  }
}

const textOf = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** The head's title and description (and their Open Graph and Twitter copies) set to `meta`. */
function withMeta(html: string, meta: LanguageMeta | undefined): string {
  const set = (h: string, re: RegExp, value: string) => h.replace(re, (_m, open: string, close: string) => `${open}${attrText(value)}${close}`)
  if (meta?.title) {
    const title = meta.title
    html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${textOf(title)}</title>`)
    for (const re of [/(<meta property="og:title" content=")[^"]*(")/, /(<meta name="twitter:title" content=")[^"]*(")/, /(<meta property="og:image:alt" content=")[^"]*(")/]) html = set(html, re, title)
  }
  if (meta?.description) {
    const description = meta.description
    for (const re of [/(<meta name="description" content=")[^"]*(")/, /(<meta property="og:description" content=")[^"]*(")/, /(<meta name="twitter:description" content=")[^"]*(")/]) html = set(html, re, description)
  }
  return html
}

/** `og:locale` as this language's full locale, and an `og:locale:alternate` for each other language. */
function withLocale(html: string, lang: string, languages: readonly string[], country?: string): string {
  const others = languages.filter((l) => l !== lang).map((l) => `<meta property="og:locale:alternate" content="${attrText(ogLocale(l, country))}" />`)
  const tag = /(\s*)<meta property="og:locale" content="[^"]*"\s*\/?>/
  const m = tag.exec(html)
  if (!m) return html
  const indent = m[1] || "\n    "
  return html.replace(tag, () => [`<meta property="og:locale" content="${attrText(ogLocale(lang, country))}" />`, ...others].map((t) => `${indent}${t}`).join(""))
}

/**
 * One `index.html` per extra language, and the hreflang set on every copy when the site's address is known.
 * `meta` gives each language its own title and description; `country` picks the regional `og:locale` ("en_GB").
 */
export function languagePages(
  html: string,
  languages: readonly string[],
  base: string,
  site?: string,
  { meta, country }: { meta?: Record<string, LanguageMeta>; country?: string } = {},
): Record<string, string> {
  // A relative base ("./") makes a copy one folder down load its assets from the wrong place: no copies then.
  if (languages.length < 2 || !base.startsWith("/")) return {}
  const root = base.endsWith("/") ? base : `${base}/`
  const pathOf = (lang: string) => `${root}${lang === languages[0] ? "" : `${lang}/`}`
  // The origin: the site's address, else the one the SEO plugin wrote into the canonical.
  const canonical = /<link rel="canonical" href="([^"]*)"/.exec(html)?.[1]
  let origin = site ? site.replace(/^(https?:\/\/[^/]+).*$/, "$1") : undefined
  if (!origin && canonical) {
    try {
      origin = new URL(canonical.replace(/&amp;/g, "&")).origin
    } catch {
      origin = undefined
    }
  }
  const href = (lang: string) => `${origin ?? ""}${pathOf(lang)}`
  const alternates =
    site && !/hreflang=/.test(html)
      ? [...languages.map((l) => `<link rel="alternate" hreflang="${attrText(l)}" href="${attrText(href(l))}" />`), `<link rel="alternate" hreflang="x-default" href="${attrText(href(languages[0]!))}" />`].join("\n    ")
      : ""
  const withAlternates = (h: string) => (alternates ? h.replace("</head>", `    ${alternates}\n  </head>`) : h)
  const pages: Record<string, string> = { "index.html": withAlternates(withLocale(withMeta(html, meta?.[languages[0]!]), languages[0]!, languages, country)) }
  for (const lang of languages.slice(1)) {
    let page = html.replace(/<html([^>]*)\blang="[^"]*"/, `<html$1lang="${attrText(lang)}"`)
    if (!/<html[^>]*\blang=/.test(page)) page = page.replace(/<html/, `<html lang="${attrText(lang)}"`)
    // Its own identity: canonical and og:url point at this language's address, not the default one.
    if (origin) {
      page = page.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${attrText(href(lang))}$2`)
      page = page.replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${attrText(href(lang))}$2`)
    } else {
      page = page.replace(/\s*<link rel="canonical" href="[^"]*"\s*\/?>/, "").replace(/\s*<meta property="og:url" content="[^"]*"\s*\/?>/, "")
    }
    page = withLocale(withMeta(page, meta?.[lang]), lang, languages, country)
    pages[`${lang}/index.html`] = withAlternates(page)
  }
  return pages
}

export function pugiPerf(): Plugin {
  let config: ResolvedConfig
  return {
    name: "pugi-perf",
    apply: "build",
    config(user) {
      const root = path.resolve(user.root ?? process.cwd())
      const languages = siteLanguages(root)
      // Pugi's own files read the address to decide the 404 and the language; they are not a router.
      const own = [`components${path.sep}site-states.tsx`, `lib${path.sep}i18n.ts`, `components${path.sep}language-switcher.tsx`]
      const router = sources(path.join(root, "src"))
        .filter((f) => !own.some((o) => f.endsWith(`${path.sep}${o}`)))
        .some((f) => usesPathRouter(readFileSync(f, "utf8"), languages))
      return { define: { __PUGI_PATH_ROUTER__: JSON.stringify(router), __PUGI_LANGS__: JSON.stringify(languages) } }
    },
    configResolved(resolved) {
      config = resolved
    },
    async closeBundle() {
      const outDir = path.resolve(config.root, config.build.outDir)
      const file = path.join(outDir, "index.html")
      if (!existsSync(file)) return
      let html = readFileSync(file, "utf8")
      try {
        html = await selfHostFonts(html, outDir, config.root, config.base || "/")
      } catch (err) {
        config.logger.warn(`[pugi-perf] fonts stay on Google Fonts: ${(err as Error).message}`)
      }
      const pageSources = sources(path.join(config.root, "src")).map((f) => readFileSync(f, "utf8"))
      if (pageSources.some((code) => /<(?:Photo|PhotoFrame)\b(?=[^>]*\bslot=["']hero["'])[^>]*>/s.test(code) && !pageShowsHeroFirst(code))) {
        config.logger.warn('[pugi-perf] A hero Photo is missing priority; add priority to enable its preload.')
      }
      if (existsSync(path.join(config.root, "src", "facts.ts"))) html = bootAfterPaint(html, outDir)
      const preload = heroPreload(config.root)
      if (preload && !html.includes("data-pugi-hero")) html = html.replace("</head>", `    ${preload}\n  </head>`)
      const languages = siteLanguages(config.root)
      let meta: Record<string, LanguageMeta> | undefined
      try {
        meta = await languageMeta(config.root, languages)
      } catch (err) {
        config.logger.warn(`[pugi-perf] language pages keep the default title: src/i18n.ts did not load (${(err as Error).message})`)
      }
      const country = siteCountry(readSeo(config.root))
      const pages = languagePages(html, languages, config.base || "/", siteUrl(config.root), { meta, country })
      writeFileSync(file, pages["index.html"] ?? html)
      for (const [rel, page] of Object.entries(pages)) {
        if (hasGoogleFontStylesheet(page)) {
          config.logger.warn(`[pugi-perf] ${rel} still references Google Fonts after build; check the generated dist/ output.`)
        }
        if (rel === "index.html") continue
        mkdirSync(path.dirname(path.join(outDir, rel)), { recursive: true })
        writeFileSync(path.join(outDir, rel), page)
      }
    },
  }
}
