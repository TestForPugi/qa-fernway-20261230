/**
 * Browser APIs that jsdom (the test environment) does not have.
 *
 * The site's own tests run in jsdom, and the platform refuses to publish a site
 * whose tests fail. jsdom has no IntersectionObserver, no ResizeObserver, no
 * matchMedia and no canvas, while the effects kit and `motion` use all four
 * (`whileInView` / `useInView`, hero sizing, reduced motion, WebGL scenes): a
 * page that works in every browser threw "IntersectionObserver is not defined"
 * under test and could not be published.
 *
 * Each stand-in is installed only where the real API is missing. Observed
 * elements are reported as fully in view, so content that reveals on scroll
 * renders in the test. Keep this file registered in `vite.config.ts`
 * (`test.setupFiles`).
 *
 * After each test the brand preview is stopped (lib/brand-preview.ts): its observer on document.body otherwise
 * outlives the test file and runs once jsdom is torn down ("document is not defined"), which a slow publish
 * machine counts as a failed test.
 *
 * The photo runtime (lib/pugi-photo.ts) has the same kind of observer, on document.documentElement. It is
 * installed once when the module loads, so it is stopped after the test file (afterAll), not after each test:
 * the file's later tests keep the page's real behaviour.
 */
import { afterAll, afterEach } from "vitest"
import { stopBrandPreview } from "./lib/brand-preview"
import { stopPhotoCollapse } from "./lib/pugi-photo"

afterEach(() => stopBrandPreview())
afterAll(() => {
  stopBrandPreview()
  stopPhotoCollapse()
})

if (typeof window !== "undefined") {
  if (typeof window.IntersectionObserver === "undefined") {
    class TestIntersectionObserver {
      readonly root: Element | Document | null
      readonly rootMargin: string
      readonly thresholds: ReadonlyArray<number>
      private readonly callback: IntersectionObserverCallback
      private readonly targets = new Set<Element>()

      constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit = {}) {
        this.callback = callback
        this.root = options.root ?? null
        this.rootMargin = options.rootMargin ?? "0px"
        const threshold = options.threshold ?? 0
        this.thresholds = Array.isArray(threshold) ? threshold : [threshold]
      }

      observe(target: Element): void {
        if (this.targets.has(target)) return
        this.targets.add(target)
        queueMicrotask(() => {
          if (!this.targets.has(target)) return
          const rect = target.getBoundingClientRect()
          const entry = {
            target,
            isIntersecting: true,
            intersectionRatio: 1,
            time: typeof performance !== "undefined" ? performance.now() : Date.now(),
            boundingClientRect: rect,
            intersectionRect: rect,
            rootBounds: null,
          } as IntersectionObserverEntry
          this.callback([entry], this as unknown as IntersectionObserver)
        })
      }

      unobserve(target: Element): void {
        this.targets.delete(target)
      }

      disconnect(): void {
        this.targets.clear()
      }

      takeRecords(): IntersectionObserverEntry[] {
        return []
      }
    }
    window.IntersectionObserver = TestIntersectionObserver as unknown as typeof IntersectionObserver
    globalThis.IntersectionObserver = window.IntersectionObserver
  }

  if (typeof window.ResizeObserver === "undefined") {
    class TestResizeObserver {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    }
    window.ResizeObserver = TestResizeObserver as unknown as typeof ResizeObserver
    globalThis.ResizeObserver = window.ResizeObserver
  }

  if (typeof window.matchMedia !== "function") {
    window.matchMedia = (query: string): MediaQueryList =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as unknown as MediaQueryList
  }

  // jsdom's scrollTo only reports "not implemented".
  window.scrollTo = (() => {}) as typeof window.scrollTo
  if (typeof Element !== "undefined" && typeof Element.prototype.scrollIntoView !== "function") {
    Element.prototype.scrollIntoView = () => {}
  }

  // jsdom's getContext reports "not implemented" (or throws) unless the native
  // `canvas` package is installed. A scene that gets null falls back the same
  // way it does on a browser without WebGL.
  if (typeof HTMLCanvasElement !== "undefined" && typeof document !== "undefined") {
    const original = HTMLCanvasElement.prototype.getContext
    // The probe's own "not implemented" report goes to jsdom's virtual console
    // (and from there to the test output); it is caught here and never shown.
    type Reporter = { emit: (event: string, ...args: unknown[]) => boolean }
    const reporter = (window as unknown as { _virtualConsole?: Reporter })._virtualConsole
    const emit = reporter?.emit
    const report = console.error
    let reported = false
    const notImplemented = (args: unknown[]) =>
      args.some((a) => /not implemented/i.test(String(a instanceof Error ? a.message : a)))
    if (reporter && emit)
      reporter.emit = (event: string, ...args: unknown[]) => {
        if (event === "jsdomError" && notImplemented(args)) {
          reported = true
          return true
        }
        return emit.call(reporter, event, ...args)
      }
    console.error = (...args: unknown[]) => {
      if (notImplemented(args)) reported = true
      else report(...args)
    }
    let works = false
    try {
      works = Boolean(original.call(document.createElement("canvas"), "2d"))
    } catch {
      works = false
    } finally {
      console.error = report
      if (reporter && emit) reporter.emit = emit
    }
    HTMLCanvasElement.prototype.getContext = function getContext(this: HTMLCanvasElement, ...args: unknown[]) {
      if (!works || reported) return null
      try {
        return (original as (...a: unknown[]) => unknown).apply(this, args)
      } catch {
        return null
      }
    } as typeof HTMLCanvasElement.prototype.getContext
  }
}
