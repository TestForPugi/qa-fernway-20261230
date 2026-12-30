import { useId, useState, type InputHTMLAttributes, type MouseEvent } from "react"
import { cn } from "@/lib/utils"

/** Today as the date input writes it (`YYYY-MM-DD`), in the visitor's own clock: a booking's `min`. */
export function today(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * A date in the site's own language. The browser's date field shows its empty mask and the chosen
 * date in the VISITOR's browser locale ("dd.mm.yyyy" on an English site), whatever the page's lang.
 * This keeps the native picker (the value sent is YYYY-MM-DD) and draws the placeholder and the
 * chosen date over it with the page's language (`<html lang>`).
 *
 * The native input is invisible under the text, and a desktop browser opens its calendar only
 * from the small picker button at the input's right edge (a click elsewhere focuses a hidden
 * "mm" part and nothing shows: a Sharp & Co. Barbers booking form, 14.11). So the button is
 * stretched over the whole field (`::-webkit-calendar-picker-indicator`, Chrome and Edge),
 * and a click asks for the picker outright (`showPicker()`, Firefox and Safari too); a phone
 * opens it on a tap as before. A browser with neither shows its own date box instead of a
 * dead field.
 */
export function DateField({ placeholder = "Select a date", className, onChange, onClick, defaultValue, value, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & { placeholder?: string }) {
  const id = useId()
  const [picked, setPicked] = useState<string>(String(value ?? defaultValue ?? ""))
  const [native, setNative] = useState(false)
  // Controlled: the date shown is always the value the form holds (a reset, a prefill, a value the
  // parent refused), the same one the input submits. Uncontrolled: the last date the visitor picked.
  const current = value !== undefined ? String(value ?? "") : picked
  const shown = (() => {
    if (!current) return ""
    const [y, m, d] = current.split("-").map(Number)
    if (!y || !m || !d) return current
    const lang = (typeof document !== "undefined" && document.documentElement.lang) || "en"
    try {
      return new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric" }).format(new Date(y, m - 1, d))
    } catch {
      return current
    }
  })()
  const openPicker = (e: MouseEvent<HTMLInputElement>) => {
    onClick?.(e)
    const input = e.currentTarget as HTMLInputElement & { showPicker?: () => void }
    if (typeof input.showPicker !== "function") {
      // An older browser with no picker call: its own date box, visible, rather than a field that does nothing.
      setNative(true)
      return
    }
    try {
      input.showPicker()
    } catch {
      // Already open (the stretched button opened it), or not allowed here: the native box still has focus.
    }
  }
  return (
    <span className={cn("relative block", className)}>
      <input
        id={rest.id ?? id}
        type="date"
        {...rest}
        {...(value !== undefined ? { value } : { defaultValue })}
        onChange={(e) => {
          setPicked(e.target.value)
          onChange?.(e)
        }}
        onClick={openPicker}
        className={cn(
          // border-box with no padding, border or margin: the hidden input is exactly the field it lies over, whatever base styles the page has.
          "peer absolute inset-0 m-0 box-border h-full w-full cursor-pointer border-0 p-0",
          native ? "opacity-100" : "opacity-0",
          "[&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0",
        )}
      />
      {/* border-box too: with its padding and border inside its width, the text lies exactly under the input whatever base styles the page has. */}
      <span aria-hidden="true" className={cn("pointer-events-none box-border block min-h-11 w-full rounded-[inherit] border border-current/30 px-3 py-2 text-base peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2", !shown && "opacity-60", native && "invisible")}>
        {shown || placeholder}
      </span>
    </span>
  )
}
