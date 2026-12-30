import { afterEach, describe, expect, it } from "vitest"
import { coversControl, probePoints, stickyBottomOffset } from "./launcher-place"

const rect = (top: number, height: number) => ({ top, bottom: top + height, left: 0, right: 390, width: 390, height, x: 0, y: top, toJSON() {} })

afterEach(() => { document.body.innerHTML = "" })

describe("ask launcher placement", () => {
  it("rises above a sticky bottom bar that is on screen", () => {
    document.body.innerHTML = '<div data-sticky-bottom id="bar"></div><div data-sticky-bottom id="off"></div>'
    document.getElementById("bar")!.getBoundingClientRect = () => rect(844 - 72, 72) as DOMRect
    document.getElementById("off")!.getBoundingClientRect = () => rect(2000, 72) as DOMRect
    expect(stickyBottomOffset(document, 844)).toBe(72)
  })
  it("no bar, no offset", () => {
    expect(stickyBottomOffset(document, 844)).toBe(0)
  })
  it("finds a link or button under the launcher, ignores plain text and itself", () => {
    document.body.innerHTML = '<button id="me"><span id="inner">Ask</span></button><p id="text">Hi</p><a id="link" href="#x"><span id="in">Book</span></a>'
    const me = document.getElementById("me")!
    const $ = (id: string) => document.getElementById(id)!
    const pts = probePoints({ left: 0, top: 0, right: 100, bottom: 40 })
    expect(pts).toHaveLength(9)
    expect(pts.some(([x]) => x < 0)).toBe(true) // the ring reaches past the edge
    expect(coversControl(me, pts, () => [$("inner"), me, $("text"), document.body])).toBe(false)
    expect(coversControl(me, pts, () => [me, $("in"), document.body])).toBe(true)
  })
})
