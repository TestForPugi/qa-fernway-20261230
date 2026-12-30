/**
 * Which `pugi:brand` / `pugi:demo` messages a page listens to. Shared by every listener (brand.ts, brand-preview.ts,
 * site-form.ts); no imports, so site-form.ts can use it without loading the brand slot.
 */

/**
 * Origins whose messages count: Pugi's own sites (the logo maker and the console, every environment) over https,
 * and a local page for development. Anything else is ignored. Same rule as the shop's
 * templates/shop/_core/src/shop/brand-preview.ts.
 */
export function allowedOrigin(origin: string): boolean {
  let u: URL
  try {
    u = new URL(origin)
  } catch {
    return false
  }
  if (u.origin !== origin) return false
  const host = u.hostname.toLowerCase()
  if (u.protocol === "http:") return host === "localhost" || host === "127.0.0.1"
  if (u.protocol !== "https:") return false
  return ["pugi.io", "pugi.dev", "pugi.app", "pugi.ai"].some((d) => host === d || host.endsWith(`.${d}`))
}

/** A message counts only in a frame, from the parent frame, and from a Pugi origin (`allowedOrigin`). */
export function isTrustedBrandMessage(e: Pick<MessageEvent, "source" | "origin">, win: Pick<Window, "parent"> = window): boolean {
  return win.parent !== win && e.source === win.parent && allowedOrigin(e.origin)
}
