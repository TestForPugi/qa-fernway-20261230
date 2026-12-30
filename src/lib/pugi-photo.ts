// Pugi's photo runtime (PUG-217). Pugi lays this file: keep it, never edit it.
// A photo slot with no photograph, or one whose file fails to load, leaves nothing on the page: the
// component renders one hidden marker (missingPhoto), and this module hides every box around it that
// holds nothing else. It answers Pugi's photo check too, which opens the page with a registry defined.

export type PhotoMissing = "empty" | "failed"

const CHECK = "__PUGI_PHOTO_CHECK__"
const SLOT = "data-pugi-photo"
const MISSING = "data-pugi-photo-missing"
const COLLAPSED = "data-pugi-photo-collapsed"

type Ask = { slot: string; src?: string; variants?: string[] }
type Registry = { protocol?: number; asks?: Ask[] }

function registry(): Registry | undefined {
  const value = (globalThis as Record<string, unknown>)[CHECK]
  return value && typeof value === "object" ? (value as Registry) : undefined
}

const opened = registry()
if (opened) opened.protocol = 1

/** The page asked for this slot's photograph. Recorded only while Pugi's photo check has the page open. */
export function askPhoto(slot: string, src?: string, variants?: readonly string[]): void {
  const r = registry()
  if (!r) return
  if (!Array.isArray(r.asks)) r.asks = []
  r.asks.push({ slot, ...(src ? { src } : {}), ...(variants && variants.length ? { variants: [...variants] } : {}) })
}

/** The props of the hidden marker a photo leaves where it has no picture: spread them on a <span />. */
export function missingPhoto(slot: string, why: PhotoMissing): Record<string, string | boolean> {
  return { hidden: true, [SLOT]: slot, [MISSING]: why }
}

// The page's mount and the document itself are never hidden, whatever they hold.
function mount(el: Element): boolean {
  return el === document.body || el === document.documentElement || el.id === "root" || el.id === "app"
}

// Whether everything inside `el` is a missing photo: markers, white space, comments, and boxes that
// hold only those. An empty element (a divider, an overlay) or a shown <img> is content.
function onlyMissing(el: Element, memo: Map<Element, boolean>): boolean {
  const known = memo.get(el)
  if (known !== undefined) return known
  let only = el.childNodes.length > 0
  for (const node of Array.from(el.childNodes)) {
    if (node.nodeType === Node.COMMENT_NODE) continue
    if (node.nodeType === Node.TEXT_NODE) {
      if ((node.textContent ?? "").trim()) only = false
    } else if (node.nodeType !== Node.ELEMENT_NODE) {
      only = false
    } else if (!(node as Element).hasAttribute(MISSING) && !onlyMissing(node as Element, memo)) {
      only = false
    }
    if (!only) break
  }
  memo.set(el, only)
  return only
}

// Every box that holds only missing photos, from each marker up to the first box with anything else.
function boxes(): Set<Element> {
  const out = new Set<Element>()
  const memo = new Map<Element, boolean>()
  for (const marker of Array.from(document.querySelectorAll("[" + MISSING + "]"))) {
    for (let box = marker.parentElement; box && !mount(box) && onlyMissing(box, memo); box = box.parentElement) out.add(box)
  }
  return out
}

// Hide what holds only missing photos, show again what no longer does. Only this module's own
// attribute changes; it is not observed, so these writes start no new pass.
function pass(): void {
  const want = boxes()
  for (const el of Array.from(document.querySelectorAll("[" + COLLAPSED + "]"))) if (!want.has(el)) el.removeAttribute(COLLAPSED)
  for (const el of want) if (!el.hasAttribute(COLLAPSED)) el.setAttribute(COLLAPSED, "")
}

/** The page is still there: false once a test file's jsdom is torn down (no `document`, or no body). */
const pageAlive = () => typeof document !== "undefined" && document !== null && Boolean(document.body)

let observer: MutationObserver | null = null

function install(): void {
  if (typeof document === "undefined" || typeof MutationObserver === "undefined") return
  const w = globalThis as Record<string, unknown>
  if (w.__PUGI_PHOTO_COLLAPSE__) return
  w.__PUGI_PHOTO_COLLAPSE__ = true
  const style = document.createElement("style")
  style.setAttribute("data-pugi-photo-style", "")
  style.textContent = "[" + COLLAPSED + "]{display:none!important}"
  ;(document.head ?? document.documentElement).appendChild(style)
  // A mutation callback runs before the next paint, so a box never shows empty for a frame.
  // A callback queued before the page went away (a test file's jsdom torn down) must not touch it.
  observer = new MutationObserver(() => {
    if (observer && pageAlive()) pass()
  })
  observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [MISSING] })
  pass()
}

/**
 * Stops the photo runtime's observer. A page never needs it (the observer lives as long as the page); the test
 * setup calls it after the test file, so the observer never outlives its jsdom ("document is not defined").
 * The runtime adds no event listeners, so the observer is all there is to stop.
 */
export function stopPhotoCollapse(): void {
  observer?.disconnect()
  observer = null
  // A fresh copy of this module on the same global (the next test file) installs again.
  delete (globalThis as Record<string, unknown>).__PUGI_PHOTO_COLLAPSE__
}

install()
