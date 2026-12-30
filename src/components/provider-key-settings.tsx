import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { DEMO_MESSAGE, PROVIDERS, providerStatus, saveProviderKey, type Provider } from "@/lib/provider-keys"

export function ProviderKeySettings() {
  return <section aria-label="AI provider settings" className="space-y-6 p-4">
    <h1 className="text-xl font-semibold">AI provider keys</h1>
    <p>Use your own provider account. Usage is billed by the provider.</p>
    {(Object.keys(PROVIDERS) as Provider[]).map((provider) => <ProviderKeyForm key={provider} provider={provider} />)}
  </section>
}

function ProviderKeyForm({ provider }: { provider: Provider }) {
  const [key, setKey] = useState("")
  const [configured, setConfigured] = useState(false)
  const [busy, setBusy] = useState(true)
  const [message, setMessage] = useState("")
  useEffect(() => {
    void providerStatus(provider).then(setConfigured).catch(() => setMessage("Could not load settings.")).finally(() => setBusy(false))
  }, [provider])
  async function save(event: FormEvent, remove = false) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    // Clear the password field before the request; never persist it in browser storage.
    const value = remove ? "" : key.trim()
    setKey("")
    try {
      await saveProviderKey(provider, value)
      setConfigured(!remove)
      window.dispatchEvent(new Event("provider-key-changed"))
      setMessage(remove ? "Key removed." : "Key saved. Provider requests may still fail if the key is invalid or has no credit.")
    } catch {
      setMessage("Could not save settings. Sign in as the app owner; the app secret service must be connected.")
    } finally {
      setBusy(false)
    }
  }
  return <form onSubmit={save} className="space-y-2 rounded border p-4">
    <h2>{PROVIDERS[provider].name}</h2>
    <p><a href={PROVIDERS[provider].link} target="_blank" rel="noreferrer">Create an API key</a> in your provider account, enable billing, then paste it here and save.</p>
    <p role="status">{busy ? "Checking settings…" : configured ? "API key saved" : DEMO_MESSAGE}</p>
    <label className="block">API key <input aria-label={`${PROVIDERS[provider].name} API key`} type="password" autoComplete="off" value={key} onChange={(event) => setKey(event.target.value)} /></label>
    <button type="submit" disabled={busy || !key.trim()}>Save key</button>{" "}
    <button type="button" disabled={busy || !configured} onClick={(event) => void save(event, true)}>Remove key</button>
    <p role="status">{message}</p>
  </form>
}

/** Wrap paid features: no generation controls or sample output are rendered without a key. */
export function ProviderFeature({ provider, children }: { provider: Provider; children: ReactNode }) {
  const [configured, setConfigured] = useState(false)
  useEffect(() => {
    let active = true
    let revision = 0
    const refresh = () => {
      const current = ++revision
      setConfigured(false)
      void providerStatus(provider).then((value) => { if (active && current === revision) setConfigured(value) }).catch(() => { if (active && current === revision) setConfigured(false) })
    }
    refresh()
    window.addEventListener("provider-key-changed", refresh)
    return () => {
      active = false
      window.removeEventListener("provider-key-changed", refresh)
    }
  }, [provider])
  if (configured) return <>{children}</>
  return <div><p role="status">{DEMO_MESSAGE}</p><ProviderKeySettings /></div>
}
