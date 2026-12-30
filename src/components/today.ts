import { site } from "../site.config"

const fmt = (h: number) => (h === 12 ? "12 pm" : h > 12 ? `${h - 12} pm` : `${h} am`)
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

/** "Open today, 10 am to 8 pm", or when the salon opens next. */
export function scheduleToday(now: Date): string {
  const hours = site.business.schedule[now.getDay() as 0]
  if (hours && now.getHours() < hours[1]) return `Open today, ${fmt(hours[0])} to ${fmt(hours[1])}`
  for (let i = 1; i <= 7; i++) {
    const day = (now.getDay() + i) % 7
    const next = site.business.schedule[day as 0]
    if (next) return `Opens ${i === 1 ? "tomorrow" : DAYS[day]} at ${fmt(next[0])}`
  }
  return "Opening hours below"
}
