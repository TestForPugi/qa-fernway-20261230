/** Server only. Bind these callbacks to the existing encrypted, app-scoped secret store. */
export type ProviderKeyServices = {
  authorize(request: Request, access: "owner" | "generate"): Promise<boolean>
  read(name: string): Promise<string | undefined>
  write(name: string, value: string): Promise<void>
  remove(name: string): Promise<void>
}

const TARGETS = {
  "openai/images": "https://api.openai.com/v1/images/generations",
  "openai/speech": "https://api.openai.com/v1/audio/speech",
  "replicate/prediction": "https://api.replicate.com/v1/predictions",
  "replicate/predictions": "https://api.replicate.com/v1/predictions",
} as const

/** Mount before static assets. Never deploy with permissive authorization or a plaintext store. */
export async function providerKeyResponse(request: Request, services: ProviderKeyServices): Promise<Response> {
  const match = new URL(request.url).pathname.match(/^\/api\/provider-keys\/(openai|replicate)(?:\/call\/(images|speech|predictions|prediction))?$/)
  const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } })
  if (!match) return json({ error: "Not found" }, 404)
  const operation = match[2]
  if (operation ? request.method !== "POST" : !["GET", "PUT", "DELETE"].includes(request.method)) return json({ error: "Method not allowed" }, 405)
  if (request.method !== "GET" && request.headers.get("Origin") !== new URL(request.url).origin) return json({ error: "Forbidden origin" }, 403)
  if (!await services.authorize(request, operation ? "generate" : "owner")) return json({ error: "Forbidden" }, 403)
  const name = `AI_PROVIDER_${match[1].toUpperCase()}_KEY`
  if (!operation) {
    if (request.method === "GET") return json({ configured: Boolean(await services.read(name)) })
    if (request.method === "DELETE") {
      await services.remove(name)
      return json({ configured: false })
    }
    const body = await request.text()
    if (body.length > 4096) return json({ error: "Invalid key" }, 400)
    const parsed = await Promise.resolve().then(() => JSON.parse(body) as unknown).catch(() => undefined)
    if (!parsed || typeof parsed !== "object" || !("key" in parsed) || typeof parsed.key !== "string" || !parsed.key.trim() || /[\r\n]/.test(parsed.key) || parsed.key.trim().startsWith("pugi_app_")) return json({ error: "Invalid provider key" }, 400)
    await services.write(name, parsed.key.trim())
    return json({ configured: true })
  }
  const target = TARGETS[`${match[1]}/${operation}` as keyof typeof TARGETS]
  if (!target) return json({ error: "Unsupported operation" }, 400)
  const key = await services.read(name)
  if (!key || key.startsWith("pugi_app_")) return json({ error: "Demo — add your API key to turn this on" }, 428)
  const body = await request.text()
  if (body.length > 65536) return json({ error: "Request too large" }, 413)
  const parsed = await Promise.resolve().then(() => JSON.parse(body) as unknown).catch(() => undefined)
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return json({ error: "Invalid input" }, 400)
  // Disallow callbacks: only fixed upstream hosts receive the key; never follow redirects.
  if ("webhook" in parsed) return json({ error: "Webhooks are not supported" }, 400)
  if (operation === "prediction" && (!("id" in parsed) || typeof parsed.id !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(parsed.id))) return json({ error: "Invalid prediction ID" }, 400)
  const upstream = await fetch(operation === "prediction" && "id" in parsed ? `${target}/${parsed.id}` : target, {
    method: operation === "prediction" ? "GET" : "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    ...(operation === "prediction" ? {} : { body }),
    redirect: "error",
    signal: AbortSignal.timeout(60000),
  }).catch(() => undefined)
  // Provider error bodies can contain request details. Do not relay or log them.
  if (!upstream?.ok) return json({ error: "Provider request failed", status: upstream?.status }, 502)
  return new Response(upstream.body, { status: upstream.status, headers: {
    "Content-Type": upstream.headers.get("Content-Type") ?? "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  } })
}
