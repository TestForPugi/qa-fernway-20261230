// The «Ask us» panel: quick questions, the niche's guided flows (symptom -> treatment, home -> quote, issue ->
// practice area, goal -> class) and a free question box. Every answer comes from the facts; every path ends at
// the booking / quote form or a phone number. Not a modal: the page stays usable behind it.
import { useEffect, useId, useRef, useState } from "react"
import type { AskFlow, SiteFacts } from "@/lib/facts"
import { ask, answer, type AskAnswer } from "./ask-engine"

type Msg = { who: "you" | "us"; text: string; action?: AskAnswer["action"]; options?: AskFlow["options"]; urgent?: boolean }

const QUICK = ["What are your prices?", "When are you open?", "Where are you?", "How do I book?"]

/** "Wrenway Journeys" → "Wrenway Journeys’", "Halden Yard" → "Halden Yard’s". */
export const possessive = (name: string) => (/s$/i.test(name.trim()) ? `${name.trim()}’` : `${name.trim()}’s`)

export default function AskPanel({ facts, open, onClose, title }: { facts: SiteFacts; open: boolean; onClose: () => void; title: string }) {
  const id = useId()
  const [msgs, setMsgs] = useState<Msg[]>(() => [
    { who: "us", text: facts.assistant?.greeting ?? `Hello. Ask about ${facts.name}: prices, hours, where we are or booking.` },
  ])
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) input.current?.focus()
  }, [open])
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight })
  }, [msgs])
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open) return null

  const send = async (q: string) => {
    const question = q.trim()
    if (!question || busy) return
    setText("")
    setBusy(true)
    setMsgs((m) => [...m, { who: "you", text: question }])
    const a = facts.assistant?.endpoint ? await ask(question, facts) : answer(question, facts)
    setMsgs((m) => [...m, { who: "us", text: a.text, action: a.action, urgent: a.source === "emergency" }])
    setBusy(false)
  }
  const startFlow = (flow: AskFlow) => setMsgs((m) => [...m, { who: "you", text: flow.label }, { who: "us", text: flow.question, options: flow.options }])
  const pick = (o: AskFlow["options"][number]) => setMsgs((m) => [...m, { who: "you", text: o.label }, { who: "us", text: o.answer, action: o.action }])

  return (
    <section
      role="dialog"
      aria-modal="false"
      aria-labelledby={`${id}-t`}
      className="fixed inset-x-2 bottom-2 z-50 flex max-h-[min(560px,80svh)] flex-col overflow-hidden rounded-2xl border border-[hsl(var(--border))] bg-[hsl(var(--background))] text-[hsl(var(--foreground))] shadow-2xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-[380px]"
    >
      <header className="flex items-center justify-between gap-3 border-b border-[hsl(var(--border))] px-4 py-3">
        <div>
          <h2 id={`${id}-t`} className="text-base font-semibold leading-tight">{title}</h2>
          <p className="text-xs opacity-70">Answers from {possessive(facts.name)} own prices and hours</p>
        </div>
        <button type="button" onClick={onClose} className="grid size-11 place-items-center rounded-full hover:bg-[hsl(var(--muted))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[hsl(var(--ring))]" aria-label="Close">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>

      <div ref={list} className="flex-1 space-y-3 overflow-y-auto px-4 py-3 text-sm" aria-live="polite">
        {msgs.map((m, i) =>
          m.urgent ? (
            // An emergency answer: an alert, read out at once, with the call link as its only action.
            <div key={i} role="alert" className="max-w-[92%] rounded-2xl rounded-bl-sm border border-[color-mix(in_srgb,hsl(var(--destructive))_45%,transparent)] bg-[color-mix(in_srgb,hsl(var(--destructive))_12%,hsl(var(--background)))] px-3 py-2">
              <p className="font-medium leading-relaxed">{m.text}</p>
              {m.action && (
                <a href={m.action.href} className="mt-2 inline-flex min-h-11 items-center rounded-full bg-[hsl(var(--destructive))] px-4 py-2 text-sm font-semibold text-[hsl(var(--destructive-foreground))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--ring))]">
                  {m.action.label}
                </a>
              )}
            </div>
          ) : (
          <div key={i} className={m.who === "you" ? "flex justify-end" : ""}>
            <div className={m.who === "you" ? "max-w-[85%] rounded-2xl rounded-br-sm bg-[hsl(var(--primary))] px-3 py-2 text-[hsl(var(--primary-foreground))]" : "max-w-[92%] rounded-2xl rounded-bl-sm bg-[hsl(var(--muted))] px-3 py-2"}>
              <p className="leading-relaxed">{m.text}</p>
              {m.options && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {m.options.map((o) => (
                    <button key={o.label} type="button" onClick={() => pick(o)} className="min-h-9 rounded-full border border-[hsl(var(--border))] bg-[hsl(var(--background))] px-3 py-1 text-left text-xs hover:border-[hsl(var(--primary))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[hsl(var(--ring))]">
                      {o.label}
                    </button>
                  ))}
                </div>
              )}
              {m.action && (
                <a href={m.action.href} onClick={onClose} className="mt-2 inline-flex min-h-9 items-center rounded-full bg-[hsl(var(--foreground))] px-3 py-1.5 text-xs font-medium text-[hsl(var(--background))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--ring))]">
                  {m.action.label}
                </a>
              )}
            </div>
          </div>
          ),
        )}
      </div>

      <div className="flex flex-wrap gap-1.5 border-t border-[hsl(var(--border))] px-4 pt-3">
        {(facts.assistant?.flows ?? []).map((f) => (
          <button key={f.id} type="button" onClick={() => startFlow(f)} className="min-h-9 rounded-full border border-[hsl(var(--primary))] px-3 py-1 text-xs font-medium text-[hsl(var(--primary))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[hsl(var(--ring))]">
            {f.label}
          </button>
        ))}
        {QUICK.map((q) => (
          <button key={q} type="button" onClick={() => send(q)} className="min-h-9 rounded-full border border-[hsl(var(--border))] px-3 py-1 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-[hsl(var(--ring))]">
            {q}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2 px-4 pb-4 pt-3"
        onSubmit={(e) => {
          e.preventDefault()
          void send(text)
        }}
      >
        <label htmlFor={`${id}-q`} className="sr-only">Your question</label>
        <input
          ref={input}
          id={`${id}-q`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          autoComplete="off"
          placeholder="Type a question"
          className="min-h-11 flex-1 rounded-full border border-[hsl(var(--border))] bg-transparent px-4 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[hsl(var(--ring))]"
        />
        <button type="submit" disabled={busy || !text.trim()} className="min-h-11 rounded-full bg-[hsl(var(--primary))] px-4 text-sm font-medium text-[hsl(var(--primary-foreground))] disabled:opacity-50">
          Ask
        </button>
      </form>
    </section>
  )
}
