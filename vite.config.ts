/// <reference types="vitest/config" />
import path from "node:path"
import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import { pugiSeo } from "./vite-seo"
import { pugiFacts } from "./vite-facts"
import { pugiTag } from "./vite-pugi-tag"
import { pugiPerf } from "./vite-perf"

export default defineConfig({
  // SEO head tags, robots.txt, sitemap.xml, llms.txt; previews noindex (vite-seo.ts).
  // pugiTag: where each element is written, for Pugi's visual edit; dev server only (vite-pugi-tag.ts).
  // pugiPerf: fonts served by the site itself and the hero photo preloaded; build only (vite-perf.ts).
  // pugiFacts: src/facts.ts -> content.json, seo.json (JSON-LD), llms.txt, llms-full.txt, AI-crawler policy (vite-facts.ts).
  plugins: [react(), pugiFacts(), pugiSeo(), pugiTag(), pugiPerf()],
  // Two build settings the platform gives only some apps (pugi-ai.ts): the Worker kit's own AI server and a Turnstile
  // site key. Defined here from the build environment (empty when unset), so the publish release check sees them as
  // provided (14.12: «the app reads build settings that are never set») and a plain site builds exactly as before.
  define: {
    "import.meta.env.VITE_PUGI_AI_VIA_SERVER": JSON.stringify(process.env.VITE_PUGI_AI_VIA_SERVER ?? ""),
    "import.meta.env.VITE_PUGI_TURNSTILE_SITE_KEY": JSON.stringify(process.env.VITE_PUGI_TURNSTILE_SITE_KEY ?? ""),
  },
  server: {
    // The dev server is reached through a public HTTPS proxy in the hosted
    // sandbox, so it has to listen on all interfaces and accept the proxied
    // Host header.
    host: true,
    allowedHosts: true,
    // The preview is reachable by link, and Vite serves any file under the
    // project root unless told not to: the Worker's secrets (`.dev.vars`,
    // payments and the owner's admin secret), the preview's database and
    // Pugi's state must never be one URL away. Vite's own defaults first.
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", ".dev.vars", ".dev.vars.*", "**/.pugi/**", "**/.wrangler/**"],
    },
    // And the HMR client has to be told to come back the same way.
    //
    // Left to its defaults it dials `localhost` on the dev port, which the
    // browser now treats as reaching into the local network: the customer opens
    // a tip calculator and is asked to grant it "access to other apps and
    // services on this device". Measured live 2026-09-05 — a frightening
    // permission prompt on a page that adds two numbers, and nothing about the
    // app needed it.
    //
    // Only inside the sandbox: run locally, HMR keeps its normal behaviour.
    ...(process.env.PUGI_SANDBOX === "1"
      ? { hmr: { protocol: "wss" as const, clientPort: 443 } }
      : {}),
  },
  // The platform refuses to deliver an application whose `test` script is
  // missing or failing, so the starter ships a real one. jsdom is what lets a
  // component render outside a browser.
  test: {
    environment: "jsdom",
    // Browser APIs jsdom lacks (IntersectionObserver, ResizeObserver, matchMedia,
    // canvas): the effects kit and `motion` use them, and a failing test blocks publish.
    setupFiles: ["./src/test-setup.ts"],
    // Whole-flow tests take about a second on a laptop and several times that on a busy publish machine, where
    // the 5 s default failed them (and blocked the publish). 20 s still catches a real hang.
    testTimeout: 20_000,
    // Wide enough to find the tests somebody actually writes.
    //
    // This was `src/**/*.test.{ts,tsx}` only. A lane wrote four tests in a
    // place that pattern does not reach, vitest reported the starter's single
    // smoke test, and the truthfulness gate correctly refused a summary
    // claiming "4/4 pass" against a recorded "1 passed" — so a run that had
    // already produced a green typecheck and a green build stopped there.
    // Measured live 2026-09-05 on demo-b-web.
    //
    // The gate is right and stays. What was wrong is a starter that only
    // counts tests in one directory while inviting an agent to add screens:
    // `test/` and `__tests__/` are the two other places anyone puts them, and
    // `.spec.` is as common a suffix as `.test.`.
    include: [
      "src/**/*.{test,spec}.{ts,tsx}",
      "test/**/*.{test,spec}.{ts,tsx}",
      "tests/**/*.{test,spec}.{ts,tsx}",
      "__tests__/**/*.{test,spec}.{ts,tsx}",
    ],
  },
  // Plain `dist/` — the directory every preview and deploy path already looks
  // in first. The full-stack starter emits to `dist/public` because NestJS
  // serves it; with no server there is nothing to serve it FROM, so the extra
  // level would only be a place for the preview to miss.
  build: {
    outDir: "dist",
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})
