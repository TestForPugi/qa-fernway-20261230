/**
 * Business facts -> SEO and AI files, at build time. No new dependency (esbuild comes with Vite).
 *
 * `src/facts.ts` (default export: a `SiteFacts` built from `src/site.config.ts`) is the one source.
 * Before `vite-seo.ts` reads them, this plugin writes:
 *   - `src/content.json`  name, description, language, sections, FAQ, contact and hours (generated: edit facts)
 *   - `src/seo.json`      the full schema.org record (`jsonLd`: type, address, geo, hours, prices, services,
 *                         people, sameAs) and `extraJsonLd` (FAQPage, one record per location, niche extras),
 *                         `alternates` for hreflang. `siteUrl`, `index` and `indexNowKey` are kept.
 * After the build it writes `dist/llms.txt` (short) and `dist/llms-full.txt` (everything) from the facts,
 * replacing the generic llms.txt, and sets the AI-crawler policy of robots.txt from `facts.ai`.
 *
 * No `src/facts.ts`: the plugin does nothing (apps and dashboards keep the generic files).
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import path from "node:path"
import { pathToFileURL } from "node:url"
import type { Plugin } from "vite"
import { jsonLdOf, llmsText, type SiteFacts } from "./src/lib/facts"

async function loadFacts(root: string): Promise<SiteFacts | undefined> {
  const entry = path.join(root, "src/facts.ts")
  if (!existsSync(entry)) return undefined
  const { build } = await import("esbuild")
  // Inside the project (so `react` etc. resolve from its node_modules) but not in node_modules: that is often a
  // shared link (template lab), and two parallel builds writing one cache file swapped each other's facts (08.12).
  const outfile = path.join(root, ".pugi", `facts-${process.pid}-${Date.now()}.mjs`)
  mkdirSync(path.dirname(outfile), { recursive: true })
  await build({
    entryPoints: [entry],
    bundle: true,
    format: "esm",
    platform: "node",
    outfile,
    logLevel: "silent",
    tsconfig: path.join(root, "tsconfig.json"),
    loader: { ".css": "empty", ".webp": "empty", ".png": "empty", ".jpg": "empty", ".svg": "empty", ".avif": "empty" },
    external: ["react", "react-dom", "motion", "motion/*"],
  })
  try {
    const mod = (await import(pathToFileURL(outfile).href)) as { default?: SiteFacts; facts?: SiteFacts }
    return mod.default ?? mod.facts
  } finally {
    rmSync(outfile, { force: true })
  }
}

function readJson(file: string): Record<string, unknown> {
  try {
    return JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>
  } catch {
    return {}
  }
}

function writeIfChanged(file: string, text: string) {
  if (existsSync(file) && readFileSync(file, "utf8") === text) return
  writeFileSync(file, text)
}

export function writeFactsFiles(root: string, f: SiteFacts) {
  const place = f.place ?? f.places?.[0]
  const hours = f.hours ?? place?.hours
  const content = {
    lang: f.lang,
    name: f.name,
    description: f.description,
    hero: { headline: f.name, subline: f.description },
    // FAQPage goes in seo.json extraJsonLd (from the facts), so no "faq" section here: it would be written twice.
    sections: (f.sections ?? []).map((s) => ({ id: s.id, title: s.title, intro: s.summary })),
    contact: {
      title: "Contact",
      ...(f.phone ? { phone: f.phone } : {}),
      ...(f.email ? { email: f.email } : {}),
      // vite-seo.ts puts this into streetAddress of the record: the street only; locality and country are already there.
      ...(place ? { address: place.street } : {}),
      ...(hours?.length ? { hours } : {}),
    },
  }
  const seoFile = path.join(root, "src/seo.json")
  const seo = readJson(seoFile)
  const { main, extra } = jsonLdOf(f)
  seo.jsonLd = main
  seo.extraJsonLd = extra.map((e) => {
    const { ["@context"]: _drop, ...rest } = e
    return rest
  })
  seo.alternates = (f.languages ?? []).filter((l) => l.url).map((l) => ({ lang: l.code, url: l.url }))
  writeIfChanged(path.join(root, "src/content.json"), `${JSON.stringify(content, null, 2)}\n`)
  writeIfChanged(seoFile, `${JSON.stringify(seo, null, 2)}\n`)
}

export function pugiFacts(): Plugin {
  let root = process.cwd()
  let facts: SiteFacts | undefined
  return {
    name: "pugi-facts",
    enforce: "pre",
    async configResolved(config) {
      root = config.root
      facts = await loadFacts(root)
      if (!facts) return
      writeFactsFiles(root, facts)
      // robots.txt (vite-seo.ts): training crawlers allowed unless the owner switched them off.
      if (facts.ai?.train !== false && process.env.PUGI_AI_TRAIN === undefined) process.env.PUGI_AI_TRAIN = "1"
    },
    writeBundle(options) {
      if (!facts) return
      const out = options.dir ?? path.resolve(root, "dist")
      const seo = readJson(path.join(root, "src/seo.json"))
      const siteUrl = (process.env.PUGI_SITE_URL ?? (seo.siteUrl as string | undefined))?.replace(/\/+$/, "")
      const locale = facts.lang
      writeFileSync(path.join(out, "llms.txt"), llmsText(facts, siteUrl, false, locale))
      writeFileSync(path.join(out, "llms-full.txt"), llmsText(facts, siteUrl, true, locale))
      // Content-Signal (contentsignals.org) is not a robots.txt directive Google or Lighthouse know: Lighthouse marks
      // the file invalid (SEO 92). Kept as a comment with the same words; the policy itself is the User-agent rules.
      const robotsFile = path.join(out, "robots.txt")
      if (existsSync(robotsFile)) writeFileSync(robotsFile, readFileSync(robotsFile, "utf8").replace(/^Content-Signal:/gm, "# Content-Signal:"))
      if (facts.ai?.search === false) {
        const robots = path.join(out, "robots.txt")
        const bots = ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "DuckAssistBot", "MistralAI-User"]
        if (existsSync(robots)) writeFileSync(robots, `${readFileSync(robots, "utf8")}\n${bots.map((b) => `User-agent: ${b}`).join("\n")}\nDisallow: /\n`)
      }
    },
  }
}
