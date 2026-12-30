export const DEMO_MESSAGE = "Demo — add your API key to turn this on"
export const PROVIDERS = {
  replicate: { name: "Replicate (video)", link: "https://replicate.com/account/api-tokens" },
  openai: { name: "OpenAI (images and speech)", link: "https://platform.openai.com/api-keys" },
} as const
export type Provider = keyof typeof PROVIDERS
const BASE = "/api/provider-keys"

export async function providerStatus(provider: Provider): Promise<boolean> {
  const response = await fetch(`${BASE}/${provider}`, { credentials: "same-origin", cache: "no-store" })
  if (response.status === 404 || response.status === 503) return false
  if (!response.ok) throw new Error("Could not check API key settings.")
  if (!response.headers.get("Content-Type")?.includes("application/json")) return false
  const body = await response.json()
  return body.configured === true
}

export async function saveProviderKey(provider: Provider, key: string): Promise<void> {
  const response = await fetch(`${BASE}/${provider}`, {
    method: key ? "PUT" : "DELETE",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    ...(key ? { body: JSON.stringify({ key }) } : {}),
  })
  if (!response.ok) throw new Error("Could not save API key. Owner access and the app secret service are required.")
}

/** Returns real provider bytes/JSON, including pending jobs; never a sample result. */
export async function callProvider(provider: Provider, operation: string, input: unknown): Promise<Response> {
  const response = await fetch(`${BASE}/${provider}/call/${encodeURIComponent(operation)}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  })
  if (response.status === 404 || response.status === 503 || response.status === 428) throw new Error(DEMO_MESSAGE)
  if (!response.ok) throw new Error(`Provider request failed (${response.status}).`)
  if (!/^(application\/json|audio\/)/.test(response.headers.get("Content-Type") ?? "")) throw new Error(DEMO_MESSAGE)
  return response
}
