// «Ask us»: answers from the business facts only. In the template it runs here, in the page, with no network
// call and no key: it matches the question to a fact (price, hours, address, phone, booking, a FAQ) and says it
// plainly, or hands over to the booking / quote form. After Remix, `facts.assistant.endpoint` points at the Pugi AI
// gateway of the published site; the widget sends the question there and falls back to this when it fails.
// Before any of that, a question that describes an emergency or a crisis gets the emergency number and nothing
// else (red-flags.ts), here and on the live path alike.
import { closedText, hoursText, placeText, priceText, type SiteFacts } from "@/lib/facts"
import { emergencyAnswer, emergencyLines, isSymptom, redFlag } from "./red-flags"

export interface AskAnswer {
  text: string
  action?: { label: string; href: string }
  /** Which fact answered; "none" = handed over to a person; "emergency" = a red flag, the emergency number only. */
  source: "faq" | "price" | "hours" | "place" | "contact" | "booking" | "about" | "none" | "emergency"
}

/** The emergency answer when the question is a red flag, else undefined. */
export function emergency(question: string, f: SiteFacts): AskAnswer | undefined {
  const hit = redFlag(question)
  return hit ? { ...emergencyAnswer(hit, f), source: "emergency" } : undefined
}

const telOf = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`

/** "If it gets much worse, or you have trouble breathing or swallowing, call 999." */
function emergencyLinesText(f: SiteFacts): string {
  const l = emergencyLines(f)
  return `If it gets much worse, or you have trouble breathing or swallowing, call ${l.line ?? "your local emergency number"}.`
}

const STOP = new Set("a an the is are do does i you we to of for in on at my your our me can how what when where which much many there it this that with and or be have has will would should could please".split(" "))

function words(s: string): string[] {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
}

/** Crude stemming so "cleans"/"cleaning"/"cleaned" meet. */
function stem(w: string): string {
  return w.replace(/(ings|ing|ers|er|es|s|ed)$/, "")
}

function overlap(q: string[], text: string): number {
  const t = new Set(words(text).map(stem))
  return q.reduce((n, w) => n + (t.has(stem(w)) ? 1 : 0), 0)
}

const INTENT: Array<[AskAnswer["source"], RegExp]> = [
  ["price", /\b(price|prices|cost|costs|how much|fee|fees|rate|rates|charge|cheap|expensive|quote)\b/i],
  ["hours", /\b(open|opening|hours|close|closing|closed|today|tomorrow|weekend|saturday|sunday|evening|late)\b/i],
  ["place", /\b(where|address|located|location|parking|park|directions|find you|map|near)\b/i],
  ["contact", /\b(phone|call|email|contact|number|reach|whatsapp)\b/i],
  ["booking", /\b(book|booking|appointment|reserve|reservation|schedule|slot|available|availability|sign up|enrol|enroll)\b/i],
  ["about", /\b(who|team|owner|qualified|qualification|licen[cs]e|registered|experience|years)\b/i],
]

/** The answer, from the facts only. Never invents: no matching fact -> a hand-over to the booking form or phone. */
export function answer(question: string, f: SiteFacts): AskAnswer {
  // Red flags first: someone who cannot breathe gets the emergency number, never a booking link.
  const urgent = emergency(question, f)
  if (urgent) return urgent
  const q = words(question)
  const book = f.booking
  const place = f.place ?? f.places?.[0]
  const hours = f.hours ?? place?.hours

  // A FAQ whose question shares most words with this one is the best answer: written by the business.
  const faq = (f.faq ?? [])
    .map((qa) => ({ qa, score: overlap(q, qa.q) * 2 + overlap(q, qa.a) * 0.5 }))
    .sort((a, b) => b.score - a.score)[0]

  const intent = INTENT.find(([, re]) => re.test(question))?.[0]

  if (intent === "price") {
    const services = (f.services ?? []).filter((s) => s.price !== undefined)
    const hits = services.map((s) => ({ s, score: overlap(q, `${s.name} ${s.category ?? ""} ${s.description ?? ""}`) })).filter((x) => x.score > 0)
    hits.sort((a, b) => b.score - a.score)
    const list = (hits.length ? hits.map((h) => h.s) : services).slice(0, hits.length ? 3 : 4)
    if (list.length) {
      const lines = list.map((s) => `${s.name}: ${priceText(s, f.currency, f.lang)}`).join(". ")
      return { text: `${hits.length ? "" : "A few of our prices. "}${lines}.`, action: book, source: "price" }
    }
  }
  if (faq && faq.score >= 3) return { text: faq.qa.a, action: book, source: "faq" }
  if (intent === "hours" && hours?.length) {
    return { text: `${f.name} is open ${hoursText(hours)}. ${closedText(hours)}`, action: book, source: "hours" }
  }
  if (intent === "place") {
    const places = f.places ?? (place ? [place] : [])
    if (places.length) {
      return { text: places.map((p) => `${p.name ?? f.name}: ${placeText(p)}.`).join(" "), action: { label: "How to find us", href: `#${(f.sections ?? []).find((s) => /visit|contact|where|location|find|area/i.test(s.id))?.id ?? "main"}` }, source: "place" }
    }
  }
  if (intent === "contact" && (f.phone || f.email)) {
    return { text: [f.phone && `Call ${f.phone}`, f.email && `email ${f.email}`].filter(Boolean).join(" or ") + ".", source: "contact" }
  }
  if (intent === "booking" && book) return { text: `You can book online: it takes about a minute.${f.phone ? ` Or call ${f.phone}.` : ""}`, action: book, source: "booking" }
  if (intent === "about" && f.about) return { text: f.about.summary, source: "about" }
  if (faq && faq.score >= 2) return { text: faq.qa.a, action: book, source: "faq" }
  // Pain, swelling, a fall: a person should hear it first, so the hand-over is the phone, not the booking form.
  if (isSymptom(question)) {
    const line = emergencyLinesText(f)
    return {
      text: `I can't judge symptoms here. ${f.phone ? `Please call ${f.phone} and a person will tell you what to do next.` : "Please send us a message and a person will tell you what to do next."} ${line}`,
      action: f.phone ? { label: `Call ${f.phone}`, href: telOf(f.phone) } : undefined,
      source: "none",
    }
  }
  return {
    text: `I can answer about prices, opening hours, where we are and booking. For anything else, ${f.phone ? `call ${f.phone}` : "send us a message"} and a person will reply.`,
    action: book,
    source: "none",
  }
}

/** The live answer after Remix (the Pugi AI gateway), else the local one. Never throws. */
export async function ask(question: string, f: SiteFacts, fetcher: typeof fetch = fetch): Promise<AskAnswer> {
  // The same red-flag check as the local answer, before any request: an emergency never waits on the network.
  const urgent = emergency(question, f)
  if (urgent) return urgent
  const endpoint = f.assistant?.endpoint
  if (!endpoint) return answer(question, f)
  try {
    const res = await fetcher(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: question.slice(0, 500) }),
    })
    if (!res.ok) throw new Error(String(res.status))
    const body = (await res.json()) as { text?: string; action?: { label: string; href: string } }
    if (!body.text) throw new Error("empty")
    // A reply that talks about an emergency carries no button but a call; a symptom question gets no booking.
    if (redFlag(body.text)) {
      const call = emergencyAnswer({ kind: "medical", id: "reply" }, f).action
      return { text: body.text, action: call, source: "emergency" }
    }
    const intent = INTENT.find(([, re]) => re.test(question))?.[0]
    const bookable = !isSymptom(question) || intent === "price" || intent === "booking"
    const action = body.action && (bookable || !/^#|book|appointment|reserv/i.test(`${body.action.href} ${body.action.label}`)) ? body.action : bookable ? f.booking : undefined
    return { text: body.text, action, source: "faq" }
  } catch {
    return answer(question, f)
  }
}
