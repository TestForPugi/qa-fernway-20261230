import { afterEach, describe, expect, it, vi } from "vitest"
import { stopPhotoCollapse } from "./pugi-photo"

const tick = () => new Promise((r) => setTimeout(r, 0))
const COLLAPSED = "data-pugi-photo-collapsed"

// A box that holds only a missing photo: the runtime hides it.
function emptyBox(): HTMLElement {
  const box = document.createElement("figure")
  const marker = document.createElement("span")
  marker.hidden = true
  marker.setAttribute("data-pugi-photo", "hero")
  marker.setAttribute("data-pugi-photo-missing", "empty")
  box.appendChild(marker)
  return box
}

describe("the photo runtime's observer is torn down with the page", () => {
  const errors: unknown[] = []
  const onError = (e: ErrorEvent) => errors.push(e.error ?? e.message)
  let stopFresh: (() => void) | null = null

  afterEach(() => {
    stopFresh?.()
    stopFresh = null
    vi.unstubAllGlobals()
    window.removeEventListener("error", onError)
    errors.length = 0
    document.body.innerHTML = ""
  })

  // A fresh copy of the runtime, as a page loads it (the test setup's copy is stopped first).
  async function started() {
    window.addEventListener("error", onError)
    stopPhotoCollapse()
    vi.resetModules()
    const fresh = await import("./pugi-photo")
    stopFresh = fresh.stopPhotoCollapse
    const live = emptyBox()
    document.body.appendChild(live)
    await tick()
    expect(live.hasAttribute(COLLAPSED)).toBe(true)
    return fresh
  }

  it("after stopPhotoCollapse a DOM change is left alone, with no error", async () => {
    const fresh = await started()
    fresh.stopPhotoCollapse()
    const late = emptyBox()
    document.body.appendChild(late)
    await tick()
    expect(late.hasAttribute(COLLAPSED)).toBe(false)
    expect(errors).toEqual([])
  })

  it("a mutation queued as the page goes away does not touch the missing document", async () => {
    await started()
    const late = emptyBox()
    document.body.appendChild(late)
    // As after a test file's jsdom is torn down: the observer's callback runs with no `document`.
    vi.stubGlobal("document", undefined)
    await tick()
    vi.unstubAllGlobals()
    expect(late.hasAttribute(COLLAPSED)).toBe(false)
    expect(errors).toEqual([])
  })
})
