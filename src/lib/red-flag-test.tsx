// Test helpers for the red-flag check on forms (lib/red-flag-field.tsx): mount a component, type into a field the
// way a person does, press a button, and find the alert. Used by the starter's own tests and by any template that
// tests its forms; nothing in the page imports it.
import { act, type ReactElement } from "react"
import { createRoot, type Root } from "react-dom/client"

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** What the jury typed into a booking note: it must get the emergency number and never a booking. */
export const RED_FLAG_TEXT = "crushing chest pain and I can't breathe"
/** Ordinary notes that must pass untouched. */
export const ORDINARY_TEXTS = ["can I bring my dog", "what time do you close"]

const mounted: Array<{ root: Root; el: HTMLElement }> = []

export async function mount(ui: ReactElement): Promise<HTMLElement> {
  const el = document.createElement("div")
  document.body.appendChild(el)
  const root = createRoot(el)
  await act(async () => {
    root.render(ui)
  })
  mounted.push({ root, el })
  return el
}

export function unmountAll() {
  for (const { root, el } of mounted.splice(0)) {
    act(() => root.unmount())
    el.remove()
  }
}

/** Types `value` into an input or a textarea (React sees an input event, as from a keyboard). */
export async function typeInto(field: Element | null | undefined, value: string) {
  if (!field) throw new Error("field not found")
  const input = field as HTMLInputElement | HTMLTextAreaElement
  const proto = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value)
    input.dispatchEvent(new Event("input", { bubbles: true }))
  })
}

export async function press(el: Element | null | undefined) {
  if (!el) throw new Error("element not found")
  await act(async () => {
    ;(el as HTMLElement).click()
  })
  await act(async () => {})
}

/** Fires the form's submit event, as Enter does, past the browser's own required-field check (the form's onSubmit runs). */
export async function submitForm(form: Element | null | undefined) {
  if (!form) throw new Error("form not found")
  await act(async () => {
    form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
  })
  await act(async () => {})
}

/** The red-flag alerts on screen (RedFlagAlert). */
export const redFlagAlerts = (root: ParentNode) => Array.from(root.querySelectorAll<HTMLElement>('[role="alert"][data-red-flag]'))
