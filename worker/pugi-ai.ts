/**
 * The app's AI, from its own server. The page calls `/api/pugi-ai/chat/completions` (src/lib/pugi-ai.ts does it when
 * the app has this server); this Worker adds the app's server key and forwards to the app's AI address. The key never
 * reaches the page.
 *
 *   env.PUGI_AI_KEY   the app's server key, set by Pugi (preview: `.dev.vars`; published: a Worker secret)
 *   env.PUGI_AI_URL   the app's AI address, set by Pugi (VITE_PUGI_AI_URL is accepted in the preview)
 *
 * The relay is not an open door to the app's allowance: it answers only the app's own pages (same origin) that prove
 * a visitor with a short-lived visitor token (`x-pugi-visitor-token`, got with Turnstile from the AI address by
 * src/lib/pugi-ai.ts). The token goes on to the AI address, which checks it and limits each visitor.
 *
 * Wire it before the app's own routes in worker/index.ts:
 *
 *   const ai = await pugiAiRoute(request, env)
 *   if (ai) return ai
 *
 * Server code of the app calls the model with `callServerAi(env, { messages })` (same body as OpenAI's chat
 * completions; omit `model`). Never send the key anywhere else, never log it, never put it in a `VITE_*` name.
 */
export interface PugiAiEnv {
  PUGI_AI_KEY?: string
  PUGI_AI_URL?: string
  VITE_PUGI_AI_URL?: string
  VITE_PUGI_AI_SURFACE?: string
  /** `cloudflare` on the published Worker (set by Pugi): only there is `cf-connecting-ip` the visitor's address. */
  PUGI_APP_RUNTIME?: string
}

const ROUTE = "/api/pugi-ai/chat/completions"
/** The same ceiling the AI address has: one downsized photo plus the conversation (bytes). */
const MAX_BODY_BYTES = 1_500_000
const VISITOR_HEADER = "x-pugi-visitor-token"

/** The app's AI address without a trailing slash, or "" when AI is not connected. */
export function pugiAiAddress(env: PugiAiEnv): string {
  return (env.PUGI_AI_URL || env.VITE_PUGI_AI_URL || "").trim().replace(/\/+$/, "")
}

/** POST an OpenAI-shaped body to the app's AI address with the app's key. Returns the raw response. */
export async function callServerAi(
  env: PugiAiEnv,
  body: unknown,
  init: { signal?: AbortSignal; visitorToken?: string } = {},
): Promise<Response> {
  const base = pugiAiAddress(env)
  if (!base) return Response.json({ error: { code: "app_not_found", message: "AI is not connected to this app yet." } }, { status: 503 })
  const headers: Record<string, string> = { "Content-Type": "application/json" }
  if (env.PUGI_AI_KEY) headers.Authorization = `Bearer ${env.PUGI_AI_KEY}`
  if (init.visitorToken) headers[VISITOR_HEADER] = init.visitorToken
  if (env.VITE_PUGI_AI_SURFACE === "preview") headers["x-pugi-app-surface"] = "preview"
  return fetch(`${base}/chat/completions`, { method: "POST", headers, body: JSON.stringify(body), signal: init.signal })
}

/** The request body, or null past `max` bytes (counted while it streams in, whatever Content-Length says). */
export async function readBodyCapped(request: Request, max: number): Promise<string | null> {
  if (!request.body) return ""
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > max) {
      await reader.cancel().catch(() => undefined)
      return null
    }
    chunks.push(value)
  }
  const all = new Uint8Array(total)
  let at = 0
  for (const c of chunks) {
    all.set(c, at)
    at += c.byteLength
  }
  return new TextDecoder().decode(all)
}

/** A request from this app's own page: its Origin is this origin, or the browser says same-origin. */
export function sameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("Origin")
  if (origin) return origin === new URL(request.url).origin
  return request.headers.get("Sec-Fetch-Site") === "same-origin"
}

/**
 * `POST /api/pugi-ai/chat/completions` from the app's own pages: forwarded with the key. Anything else: null (not
 * this route). Refused: another site's page (403), no visitor token (401), a body over the limit (413).
 */
export async function pugiAiRoute(request: Request, env: PugiAiEnv): Promise<Response | null> {
  const url = new URL(request.url)
  if (url.pathname !== ROUTE) return null
  const json = (status: number, code: string, message: string) =>
    Response.json({ error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } })
  if (request.method !== "POST") return json(405, "method_not_allowed", "Method not allowed.")
  if (!sameOriginRequest(request)) return json(403, "origin_not_allowed", "This website may not use this app's AI.")
  const visitorToken = request.headers.get(VISITOR_HEADER) ?? ""
  if (!/^pugi_vt_[A-Za-z0-9_.-]{20,2000}$/.test(visitorToken)) {
    return json(401, "visitor_token_required", "This page needs a refresh before AI can answer.")
  }
  if (Number(request.headers.get("Content-Length") ?? "0") > MAX_BODY_BYTES) {
    return json(413, "payload_too_large", "This request is too large. Send one smaller photo at a time.")
  }
  const text = await readBodyCapped(request, MAX_BODY_BYTES)
  if (text === null) return json(413, "payload_too_large", "This request is too large. Send one smaller photo at a time.")
  let body: Record<string, unknown>
  try {
    const parsed = JSON.parse(text) as unknown
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object")
    body = parsed as Record<string, unknown>
  } catch {
    return json(400, "invalid_body", "This request could not be read.")
  }
  // The visitor's address only where the platform sets it (Cloudflare's edge); in the preview any client could write
  // that header. The AI address limits each visitor by the token regardless.
  delete body.user
  const ip = env.PUGI_APP_RUNTIME === "cloudflare" ? request.headers.get("cf-connecting-ip") : null
  if (ip) body.user = `ip:${ip}`
  const upstream = await callServerAi(env, body, { signal: request.signal, visitorToken })
  const headers = new Headers({ "Content-Type": upstream.headers.get("Content-Type") ?? "application/json", "Cache-Control": "no-store" })
  const retry = upstream.headers.get("Retry-After")
  if (retry) headers.set("Retry-After", retry)
  return new Response(upstream.body, { status: upstream.status, headers })
}
