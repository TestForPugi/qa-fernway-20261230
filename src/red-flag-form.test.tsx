import { act } from "react"
import { afterEach, expect, test, vi } from "vitest"
import App from "./App"
import { ORDINARY_TEXTS, RED_FLAG_TEXT, mount, press, redFlagAlerts, typeInto, unmountAll } from "@/lib/red-flag-test"

afterEach(() => {
  unmountAll()
  vi.useRealTimers()
})

const TODAY = new Date(2026, 11, 9, 8, 0)
const buttons = (scope: ParentNode, match: RegExp | string) =>
  [...scope.querySelectorAll<HTMLButtonElement>("button")].filter((b) =>
    typeof match === "string" ? (b.getAttribute("aria-label") ?? b.textContent ?? "").trim() === match : match.test(b.getAttribute("aria-label") ?? b.textContent ?? ""),
  )

test("booking note: a red flag shows the emergency number and no booking; an ordinary note books", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout"] })
  await mount(<App today={TODAY} />)
  const p = document.getElementById("booking")!
  await press(buttons(p, /Short cut/)[0])
  await press(buttons(p, "Choose a stylist")[0])
  await press(buttons(p, "Pick a time")[0])
  await press([...p.querySelectorAll<HTMLButtonElement>('[aria-label="Start time"] button')].find((b) => !b.disabled))
  await press(buttons(p, "Add your details")[0])
  await typeInto(p.querySelector("#b-name"), "Tasha Reid")
  await typeInto(p.querySelector("#b-phone"), "718 555 0199")
  await typeInto(p.querySelector("#b-email"), "tasha@example.com")
  const note = p.querySelector("#b-note")

  await typeInto(note, RED_FLAG_TEXT)
  expect(redFlagAlerts(p)).toHaveLength(1)
  await press(p.querySelector('button[type="submit"]'))
  act(() => void vi.advanceTimersByTime(1500))
  expect(p.querySelector('[data-testid="confirmation"]')).toBeNull()

  await typeInto(note, ORDINARY_TEXTS[0]!)
  expect(redFlagAlerts(p)).toHaveLength(0)
  await press(p.querySelector('button[type="submit"]'))
  act(() => void vi.advanceTimersByTime(1500))
  expect(p.querySelector('[data-testid="confirmation"]')?.textContent).toContain("You’re booked, Tasha.")
})
