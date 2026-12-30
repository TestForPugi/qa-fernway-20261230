import { useCallback, useState } from "react"
import type { Team } from "../site.config"
import type { Booking, Choices } from "./booking-logic"

export type Step = 1 | 2 | 3 | 4

/** The client's visit as it is being put together: shared by the menu, the stylists and the booking panel. */
export function useVisit() {
  const [ids, setIds] = useState<string[]>([])
  const [choices, setChoices] = useState<Choices>({})
  const [step, setStep] = useState<Step>(1)
  const [date, setDate] = useState<string | null>(null)
  const [start, setStart] = useState<number | null>(null)
  const [booking, setBooking] = useState<Booking | null>(null)

  const toggle = useCallback((id: string) => {
    setIds((all) => (all.includes(id) ? all.filter((x) => x !== id) : [...all, id]))
    setStart(null)
  }, [])

  const choose = useCallback((team: Team, who: string) => {
    setChoices((c) => ({ ...c, [team]: who }))
    setStart(null)
  }, [])

  const reset = useCallback(() => {
    setIds([])
    setChoices({})
    setStep(1)
    setDate(null)
    setStart(null)
    setBooking(null)
  }, [])

  return { ids, toggle, choices, choose, step, setStep, date, setDate, start, setStart, booking, setBooking, reset }
}

export type Visit = ReturnType<typeof useVisit>

export function goTo(id: string) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" })
}
