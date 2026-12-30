/**
 * AI in this app, already wired. Call `askPugi()` or `chat()`; no key in the page, ever.
 *
 * `VITE_PUGI_AI_URL` is this app's own public AI address, set by the platform
 * when AI is turned on for the project. It carries no credential: the address
 * names the app, and the platform holds its limits.
 *
 * - Not set: `isConfigured()` is false. Keep the app working and say plainly,
 *   where the result goes, that AI is not connected yet. Never a made-up result.
 * - 402: the app's AI allowance is used (`PugiAiLimitReached`).
 * - 429: busy right now (`PugiAiBusy`); try again later, never in a loop.
 * - Anything else that fails on our side (404/401/403 app not connected, 5xx, the
 *   network, a timeout, an answer that is not the JSON asked for): `PugiAiError`.
 *   The visitor did nothing wrong: say "AI isn't available right now", never
 *   "we could not read your meal/photo/text".
 * - The visitor's input really is unusable (the model says it cannot see a meal
 *   in the photo): ask the model for `{"ok": false, "ask": "..."}` in that case
 *   and throw `new PugiAiUnusableInput(ask)` with a specific, friendly ask.
 * Show `friendlyAiMessage(err)` (or your own words in the app's language): it
 * logs the detail to the console and shows the visitor a plain sentence.
 */
// A DIRECT `import.meta.env.VITE_PUGI_AI_URL` access, read at call time: Vite replaces it with its literal.
const address = (): string => ((import.meta.env.VITE_PUGI_AI_URL as string | undefined) ?? "").trim().replace(/\/+$/, "")

/**
 * The app has its own server (the Worker kit sets `VITE_PUGI_AI_VIA_SERVER`, vite-worker.ts): the page never calls
 * the AI address itself. It calls its own server at `/api/pugi-ai`, which adds the app's server key (`PUGI_AI_KEY`,
 * worker/pugi-ai.ts). Without a server the page calls the AI address with a short-lived visitor token when the
 * platform gave the app a Turnstile site key (`VITE_PUGI_TURNSTILE_SITE_KEY`), else as before.
 */
const viaServer = (): boolean => import.meta.env.VITE_PUGI_AI_VIA_SERVER === "1"
const SERVER_ROUTE = "/api/pugi-ai"

type Turnstile = { render(el: HTMLElement, options: Record<string, unknown>): string; remove(id: string): void }
let visitor: { token: string; until: number } | null = null

function turnstileAnswer(siteKey: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const run = () => {
      const t = (window as unknown as { turnstile?: Turnstile }).turnstile
      if (!t) return reject(new Error("turnstile unavailable"))
      const el = document.createElement("div")
      el.style.cssText = "position:fixed;bottom:12px;right:12px;z-index:2147483647"
      document.body.appendChild(el)
      const done = (fn: () => void) => { try { t.remove(id) } catch {} el.remove(); fn() }
      const id = t.render(el, {
        sitekey: siteKey,
        appearance: "interaction-only",
        callback: (answer: string) => done(() => resolve(answer)),
        "error-callback": () => done(() => reject(new Error("turnstile failed"))),
      })
    }
    if ((window as unknown as { turnstile?: Turnstile }).turnstile) return run()
    const script = document.createElement("script")
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
    script.async = true
    script.onload = run
    script.onerror = () => reject(new Error("turnstile unavailable"))
    document.head.appendChild(script)
  })
}

/** A visitor token for this page (cached until shortly before it expires), or null to call without one. */
async function visitorToken(base: string, signal: AbortSignal): Promise<string | null> {
  const siteKey = ((import.meta.env.VITE_PUGI_TURNSTILE_SITE_KEY as string | undefined) ?? "").trim()
  if (!siteKey || typeof window === "undefined") return null
  if (visitor && visitor.until > Date.now() + 30_000) return visitor.token
  try {
    const answer = await turnstileAnswer(siteKey)
    const res = await fetch(`${base}/visitor-token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ turnstile: answer }),
      signal,
    })
    if (!res.ok) return null
    const body = (await res.json().catch(() => null)) as { token?: unknown; expiresAt?: unknown } | null
    if (typeof body?.token !== "string") return null
    visitor = { token: body.token, until: Date.parse(String(body.expiresAt)) || Date.now() + 10 * 60_000 }
    return body.token
  } catch {
    return null
  }
}

/** True when AI is connected to this app. */
export function isConfigured(): boolean {
  return address() !== ""
}

export class PugiAiNotConnected extends Error {
  constructor() {
    super("AI is not connected to this app yet.")
    this.name = "PugiAiNotConnected"
  }
}

/** 402: the app's AI allowance is used up for now. */
export class PugiAiLimitReached extends Error {
  constructor(readonly code: string) {
    super("This app has used its AI allowance.")
    this.name = "PugiAiLimitReached"
  }
}

/** 429: too many requests right now. */
export class PugiAiBusy extends Error {
  constructor(readonly code: string, readonly retryAfterSeconds: number | null) {
    super("AI is busy right now.")
    this.name = "PugiAiBusy"
  }
}

/**
 * Our side failed, not the visitor: 404/401/403 (AI not connected to this app), 5xx, the network (`status` 0,
 * `code` "network"), a timeout (`code` "timeout") or an answer that is not what was asked (`code` "bad_reply").
 */
export class PugiAiError extends Error {
  constructor(readonly status: number, readonly code: string | null) {
    super(`AI request failed (${status}${code ? ` ${code}` : ""}).`)
    this.name = "PugiAiError"
  }
}

/** The visitor's input really cannot be used (no meal in the photo, an empty text). `ask` is shown as is. */
export class PugiAiUnusableInput extends Error {
  constructor(readonly ask: string) {
    super(ask)
    this.name = "PugiAiUnusableInput"
  }
}

/** What a visitor sees when the failure is ours. Never blame their input for it. */
export const AI_UNAVAILABLE = "AI isn't available right now. Please try again in a moment."

/**
 * The sentence a visitor sees where the AI result would appear (English; write your own in the app's language).
 * Failures on our side are logged to the console with their detail and shown as one plain sentence.
 */
export function friendlyAiMessage(err: unknown): string {
  if (err instanceof PugiAiUnusableInput) return err.ask
  if (err instanceof PugiAiNotConnected) return "AI is not connected yet."
  if (err instanceof PugiAiLimitReached) return "AI is resting for now: this app has used its AI allowance. Everything else still works."
  if (err instanceof PugiAiBusy) return "AI is busy right now. Try again in a minute."
  console.error("AI request failed", err instanceof PugiAiError ? { status: err.status, code: err.code } : err)
  return AI_UNAVAILABLE
}

export interface ChatMessage {
  role: "system" | "user" | "assistant"
  content: string
}

export interface AskOptions {
  /** A data: URL or https URL, sent as an image part. */
  readonly imageUrl?: string
  /** Ask for strict JSON and parse it. */
  readonly json?: boolean
  /** Capped at 4096. */
  readonly maxTokens?: number
  readonly signal?: AbortSignal
  /** Give up after this long (default 90 s): a `PugiAiError` with code "timeout". */
  readonly timeoutMs?: number
}

async function errorCode(response: Response): Promise<string | null> {
  const body = (await response.json().catch(() => null)) as { error?: { code?: unknown } } | null
  return typeof body?.error?.code === "string" ? body.error.code : null
}

async function complete(messages: unknown[], options: AskOptions): Promise<string> {
  if (!address()) throw new PugiAiNotConnected()
  const base = viaServer() ? SERVER_ROUTE : address()
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  if (import.meta.env.VITE_PUGI_AI_SURFACE === "preview") headers["x-pugi-app-surface"] = "preview"
  const timer = AbortSignal.timeout(Math.max(1, options.timeoutMs ?? 90_000))
  const signal = options.signal ? AbortSignal.any([options.signal, timer]) : timer
  // A visitor token from the AI address (Turnstile, review 13.12 B1): on the address itself as the bearer; through the
  // app's own relay as `x-pugi-visitor-token` (the relay refuses a page without one).
  const token = await visitorToken(address(), signal)
  if (token) {
    if (viaServer()) headers["x-pugi-visitor-token"] = token
    else headers.Authorization = `Bearer ${token}`
  }
  let response: Response
  try {
    response = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        max_tokens: Math.min(Math.max(1, Math.floor(options.maxTokens ?? 800)), 4096),
        messages,
        ...(options.json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal,
    })
  } catch (err) {
    if (options.signal?.aborted) throw err
    throw new PugiAiError(0, timer.aborted ? "timeout" : "network")
  }
  if (response.status === 402) throw new PugiAiLimitReached((await errorCode(response)) ?? "allowance_used")
  if (response.status === 429) {
    const header = response.headers.get("Retry-After")
    const raw = header === null ? NaN : Number(header)
    throw new PugiAiBusy((await errorCode(response)) ?? "rate_limited", Number.isFinite(raw) && raw >= 0 ? raw : null)
  }
  // A token the address no longer takes (expired, another page): the next call gets a fresh one, never a loop here.
  if (response.status === 401) visitor = null
  if (!response.ok) throw new PugiAiError(response.status, await errorCode(response))
  const body = (await response.json().catch(() => null)) as { choices?: Array<{ message?: { content?: unknown } }> } | null
  const content = body?.choices?.[0]?.message?.content
  if (typeof content !== "string") throw new PugiAiError(response.status, "bad_reply")
  return content
}

/** A conversation: returns the assistant's next message. */
export function chat(messages: ChatMessage[], options: AskOptions = {}): Promise<string> {
  return complete(messages, options)
}

/** One prompt, optionally with an image. Returns text, or the parsed object with `json`. */
export async function askPugi(prompt: string, options: AskOptions = {}): Promise<unknown> {
  const content: unknown[] = [{ type: "text", text: prompt }]
  if (options.imageUrl) content.push({ type: "image_url", image_url: { url: options.imageUrl } })
  const text = await complete([{ role: "user", content }], options)
  return options.json ? parseJsonReply(text) : text
}

/** Models sometimes wrap JSON in prose or fences: try the inner object. Not JSON is our failure (`bad_reply`). */
export function parseJsonReply(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    const match = text.match(/\{[\s\S]*\}/)
    if (match) {
      try {
        return JSON.parse(match[0])
      } catch {}
    }
    throw new PugiAiError(200, "bad_reply")
  }
}
