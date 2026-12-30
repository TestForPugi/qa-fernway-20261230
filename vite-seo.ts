/**
 * SEO for this site, generated at build time. No dependency: this file is
 * the whole plugin.
 *
 * What it does
 *   - `<head>` of every page: `<meta name="robots">`, canonical, Open Graph,
 *     Twitter card, `hreflang` links and JSON-LD, built from `src/content.json`
 *     (the words as they are now) and `src/seo.json` (the site's schema.org
 *     type, pages, languages, IndexNow key).
 *   - `robots.txt`, `sitemap.xml`, `llms.txt` and the IndexNow key file,
 *     written into `dist/` at build.
 *   - PREVIEWS ARE NEVER INDEXED. The dev server, `vite preview` and any build
 *     inside the Pugi sandbox (`PUGI_SANDBOX=1`) or marked `PUGI_PREVIEW=1`
 *     get `noindex, nofollow`, a `Disallow: /` robots.txt and an
 *     `X-Robots-Tag` header, so a preview URL never competes with the live
 *     site. Only the published build is indexable.
 *
 * Absolute URLs (canonical, `og:url`, the sitemap) need the site's origin:
 * `PUGI_SITE_URL` at build time, else `siteUrl` in `src/seo.json`. Without
 * one, those tags are left out and the sitemap is not written -- a relative
 * canonical is an error, not a fallback.
 *
 * More than one page: list each path in `pages` and give each its own title
 * and description in `pageMeta` (`{ "/menu": { "title": "...", "description":
 * "..." } }`); the build writes `/menu/index.html` with that page's own head,
 * canonical and Open Graph tags, so a shared link and a search result show the
 * right words. A product, an event or an offer goes in `extraJsonLd` as its own
 * schema.org object (`"@type": "Product"`, ...). The privacy and cookie pages
 * and the consent banner come from `vite-legal.ts`.
 *
 * To change the SEO of a page, edit `src/seo.json` and `src/content.json`;
 * keep this file as it is.
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs"
import path from "node:path"
import type { Plugin } from "vite"
import { consentScript, consentTag, ga4Id, writeLegalPages } from "./vite-legal"

interface Link {
  label: string
  href: string
}

interface Content {
  lang?: string
  name?: string
  description?: string
  hero?: { eyebrow?: string; headline?: string; subline?: string }
  sections?: Array<{ id?: string; kind?: string; title?: string; intro?: string; items?: unknown[] }>
  contact?: {
    title?: string
    text?: string
    email?: string
    phone?: string
    address?: string
    cta?: Link
    hours?: Array<{ days: number[]; opens: string; closes: string }>
  }
  samples?: { phone?: boolean; email?: boolean; address?: boolean }
}

interface SeoRecord {
  version?: number
  index?: boolean
  siteUrl?: string
  pages?: string[]
  alternates?: Array<{ lang: string; url: string }>
  indexNowKey?: string
  jsonLd?: Record<string, unknown>
  /** Per-page title and description, keyed by the path in `pages`. */
  pageMeta?: Record<string, { title?: string; description?: string }>
  /** More schema.org objects for the site (a Product, an Event, an Offer). */
  extraJsonLd?: Array<Record<string, unknown>>
  /** The owner's own analytics; loaded only after the visitor accepts (vite-legal.ts). */
  analytics?: { ga4?: string }
}

export interface SeoContext {
  content: Content
  seo: SeoRecord
  /** The published origin with no trailing slash, when known. */
  siteUrl?: string
  /** True only for a published (non-preview) build with `index` not false. */
  indexable: boolean
  /** `public/og.png` exists. */
  ogImage: boolean
  /**
   * The owner lets AI companies train models on the site (`PUGI_AI_TRAIN=1` at
   * build). Off by default: search and answer bots are always allowed, training
   * crawlers only on this choice. The publish step writes the same policy.
   */
  aiTrain?: boolean
}

const DAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
const MARK_START = "<!-- pugi:seo -->"
const MARK_END = "<!-- /pugi:seo -->"

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

/**
 * The named references a page's title and description carry: the escapes and
 * the typography agents write (`Kutamadze &mdash; Georgian food`). An unknown
 * name is left as written.
 */
const ENTITIES = new Map<string, string>([
  ["amp", "&"], ["lt", "<"], ["gt", ">"], ["quot", '"'], ["apos", "'"], ["nbsp", "\u00a0"],
  ["mdash", "\u2014"], ["ndash", "\u2013"], ["middot", "\u00b7"], ["hellip", "\u2026"], ["bull", "\u2022"],
  ["rsquo", "\u2019"], ["lsquo", "\u2018"], ["rdquo", "\u201d"], ["ldquo", "\u201c"], ["laquo", "\u00ab"], ["raquo", "\u00bb"],
  ["copy", "\u00a9"], ["reg", "\u00ae"], ["trade", "\u2122"], ["euro", "\u20ac"], ["pound", "\u00a3"],
  // HTML also reads these four in capitals.
  ["AMP", "&"], ["LT", "<"], ["GT", ">"], ["QUOT", '"'],
])

/**
 * Text read back out of a page (its `<title>`, its description) as the words
 * it shows, so what this file writes is escaped once. Read raw, the title
 * `withSeoHead` had just written as `Tide &amp; Bean` came out of
 * `seoHeadTags` as `Tide &amp;amp; Bean` in every link preview.
 */
const unesc = (s: string) =>
  s.replace(/&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([A-Za-z]{2,6}));/g, (whole: string, dec: string | undefined, hex: string | undefined, name: string | undefined) => {
    if (name) return ENTITIES.get(name) ?? whole
    const code = dec ? Number(dec) : Number.parseInt(hex ?? "", 16)
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
  })

// pugi:contact-facts begin -- a copy of src/lib/contact-facts.ts (this file is laid without it in some starters); keep both in step
/** A placeholder phrase: a verb that asks the owner to fill the field in, in the site's languages. */
const PLACEHOLDER_PHRASES: readonly RegExp[] = [
  // English
  /(?<![\p{L}\p{N}])(?:add|enter|insert|provide|fill in|type in|put in)\s+(?:your(?![\p{L}\p{N}])|(?:an?\s+|the\s+)(?:(?:business|full|exact|correct|street|postal|contact|company|mailing)\s+)?(?:phone|telephone|address|e-?mail|number|street)(?![\p{L}\p{N}]))/iu,
  /(?<![\p{L}\p{N}])your\s+(?:phone|telephone|address|e-?mail)(?:\s+(?:number|address|here))*(?![\p{L}\p{N}])/iu,
  // Spanish
  /(?<![\p{L}\p{N}])(?:añade|añada|añadir|agrega|agregue|agregar|introduce|introduzca|escribe|escriba|ingresa|indica|indique|pon|ponga)\s+(?:(?:tu|tus|su|sus)(?![\p{L}\p{N}])|(?:un\s+|una\s+|el\s+|la\s+)?(?:teléfono|telefono|dirección|direccion|correo|email|e-mail|número|numero|calle)(?![\p{L}\p{N}]))/iu,
  // French
  /(?<![\p{L}\p{N}])(?:ajoutez|ajoute|ajouter|saisissez|entrez|indiquez|renseignez|insérez)\s+(?:(?:votre|vos|ton|ta|tes)(?![\p{L}\p{N}])|(?:un\s+|une\s+|le\s+|la\s+|l['’])?(?:téléphone|telephone|adresse|e-?mail|courriel|numéro|numero)(?![\p{L}\p{N}]))/iu,
  // Polish
  /(?<![\p{L}\p{N}])(?:dodaj|wpisz|podaj|wprowadź|uzupełnij|dopisz)\s+(?:(?:tw\p{L}+|sw\p{L}+|wasz\p{L}*)(?![\p{L}\p{N}])|(?:\p{L}+\s+)?(?:telefon|adres|e-?mail|numer|ulic)\p{L}*)/iu,
  // Portuguese (Brazil and Portugal: "seu endereço", "a sua morada")
  /(?<![\p{L}\p{N}])(?:adicione|adicionar|insira|inserir|digite|informe|indique|coloque|preencha|acrescente)\s+(?:(?:(?:o|a|os|as)\s+)?(?:seu|sua|seus|suas)(?![\p{L}\p{N}])|(?:um\s+|uma\s+|o\s+|a\s+)?(?:telefone|endereço|endereco|morada|e-?mail|número|numero|rua)(?![\p{L}\p{N}]))/iu,
  // Ukrainian
  /(?<![\p{L}\p{N}])(?:додайте|додати|вкажіть|вкажи|введіть|впишіть|вставте|заповніть)\s+(?:(?:ваш|свій|свою|своє|твій)\p{L}*|(?:\p{L}+\s+)?(?:телефон|адрес|пошт|номер|email|e-mail)\p{L}*)/iu,
  // Russian
  /(?<![\p{L}\p{N}])(?:добавьте|добавить|укажите|указать|введите|впишите|вставьте|заполните)\s+(?:(?:ваш|свой|свою|своё|твой)\p{L}*|(?:\p{L}+\s+)?(?:телефон|адрес|почт|номер|email|e-mail)\p{L}*)/iu,
  // Japanese
  /(?:電話番号|電話|住所|メールアドレス|メール|連絡先)[をは]?ご?(?:追加|入力|記入|記載|登録)/u,
  /(?:追加|入力|記入)して(?:ください|下さい)/u,
  // Korean
  /(?:전화번호|전화|주소|이메일|연락처)(?:를|을)?\s*(?:추가|입력|기입|등록)/u,
  /(?:추가|입력)해\s*주세요/u,
  // Chinese, simplified and traditional
  /(?:添加|填写|填寫|输入|輸入|新增|增加|补充|補充)\s*(?:[您你]的|电话|電話|手机|手機|地址|邮箱|信箱|邮件|郵件|联系方式|聯絡方式|号码|號碼)/u,
  /(?:待定|待补充|待補充|待填写|待填寫)/u,
  // Status words for "not known yet", whole words only.
  /(?<![\p{L}\p{N}])(?:tba|tbc|to be (?:announced|confirmed|determined)|уточняется|уточнюється|a confirmar|por confirmar|à confirmer|do ustalenia)(?![\p{L}\p{N}])/iu,
  /(?:未定|미정)/u,
]

/** The words that name a contact field, in the 11 site locales, plus the little words around them. */
const MARKER_WORDS: ReadonlySet<string> = new Set([
  "address", "phone", "telephone", "tel", "email", "e-mail", "mail", "number", "street", "contact", "here",
  "dirección", "direccion", "teléfono", "telefono", "correo", "número", "numero", "calle", "de", "del", "aquí", "aqui",
  "adresse", "téléphone", "courriel", "numéro", "ici",
  "adres", "telefon", "numer", "ulica", "kontakt", "tutaj",
  "endereço", "endereco", "morada", "telefone", "rua", "contato", "contacto", "do", "da", "of",
  "адрес", "адреса", "телефон", "почта", "пошта", "номер", "контакт", "здесь", "тут",
  "住所", "電話番号", "電話", "メール", "メールアドレス", "連絡先",
  "주소", "전화번호", "전화", "이메일", "연락처",
  "地址", "电话", "電話號碼", "电话号码", "邮箱", "信箱", "联系方式", "聯絡方式",
])
/** Words that join a label to its owner or its article: "Your address", "Seu endereço", "a sua morada". */
const MARKER_POSSESSIVES = /^(?:your|my|the|an?|tu|tus|su|sus|el|la|votre|vos|mon|ma|le|l['’]|twój|twoj|twoje|twoja|swój|swoj|seu|sua|seus|suas|o|os|as|ваш\p{L}*|твій|свій|您的|你的|あなたの|당신의|귀하의|貴社の)$/iu
const MARKER_TOKENS = new Set(["todo", "tbd", "xxx", "n/a", "-"])
/** Words that only join a label to others; a value of nothing else is not a label. */
const JOINERS = new Set(["here", "de", "del", "do", "da", "of"])

/** The text inside every `[...]`, `<...>` and `{...}` group. */
function bracketGroups(value: string): string[] {
  return [...value.matchAll(/\[([^\]]*)\]|<([^>]*)>|\{([^}]*)\}/g)].map((m) => (m[1] ?? m[2] ?? m[3] ?? "").trim().toLowerCase())
}

/** A value that is one bracket group and nothing else: ASCII () [] {} <> and the CJK 【】（）［］「」『』〔〕〈〉《》. */
const WHOLE_BRACKET =
  /^\s*(?:\[[^\[\]]*\]|\([^()]*\)|\{[^{}]*\}|<[^<>]*>|【[^【】]*】|（[^（）]*）|［[^［］]*］|「[^「」]*」|『[^『』]*』|〔[^〔〕]*〕|〈[^〈〉]*〉|《[^《》]*》)\s*$/u

/** Is this text only label words (with a possessive, an article, a colon)? "Address", "Ваш адрес", "あなたの住所". */
function isLabelOnly(content: string): boolean {
  const words = content
    .toLowerCase()
    .replace(/[:：]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.replace(/^(?:您的|你的|あなたの|당신의|귀하의|貴社の)/u, "") || "·")
  if (words.length === 0) return false
  if (!words.every((w) => w === "·" || MARKER_WORDS.has(w) || MARKER_POSSESSIVES.test(w))) return false
  return words.some((w) => w === "·" || (MARKER_WORDS.has(w) && !JOINERS.has(w)))
}

/** Is this bracket's content only a placeholder word or phrase? */
function isMarker(content: string): boolean {
  if (content === "") return true
  if (MARKER_TOKENS.has(content)) return true
  if (PLACEHOLDER_PHRASES.some((p) => p.test(content))) return true
  return isLabelOnly(content)
}

/** The whole value is an English verb and a label: "Add address", "Enter email", "Insert address here". */
const BARE_VERB_LABEL = /^(?:add|enter|insert|provide|type)\s+(?:(?:your|the)\s+)?(?:phone|telephone|address|e-?mail|number)(?:\s+(?:number|address))?(?:\s+here)?\.?$/i

/** A value that stands for "nothing here yet" rather than for a contact. */
function isPlaceholder(value: string): boolean {
  const v = value.trim()
  if (!/[\p{L}\p{N}]/u.test(v)) return true
  const bare = v.toLowerCase().replace(/^[^\p{L}\p{N}/]+|[^\p{L}\p{N}/]+$/gu, "")
  if (MARKER_TOKENS.has(bare) || /^x+(?:[\s.-]+x+)*$/.test(bare)) return true
  if (WHOLE_BRACKET.test(v)) return true
  if (PLACEHOLDER_PHRASES.some((p) => p.test(v))) return true
  if (isLabelOnly(v)) return true
  if (BARE_VERB_LABEL.test(v)) return true
  return bracketGroups(v).some(isMarker)
}

function text(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined
}

/** The digits of a phone as one string (any script's decimal digits). */
function digitsOf(value: string): string {
  return (value.match(/\p{Nd}/gu) ?? []).join("")
}

/** One repeated digit, or a pure ascending or descending sequence (9 continues to 0): "0000000", "1234567", "123-456-7890". */
function isFillerRun(digits: string): boolean {
  if (digits.length < 5) return false
  const steps = new Set<number>()
  for (let i = 1; i < digits.length; i++) steps.add((Number(digits[i]) - Number(digits[i - 1]) + 10) % 10)
  return steps.size === 1 && (steps.has(0) || steps.has(1) || steps.has(9))
}

/**
 * A phone is a real one from five digits up (an owner's own "13 13 13" or
 * "2-15-30" is real) unless it is filler: its WHOLE national number, after a
 * country code of 0 to 3 digits, is one repeated digit or one ascending or
 * descending sequence ("000-000-0000", "1234567", "123-456-7890",
 * "+351 000 000 000"). A golden number such as "+380 44 123 45 67" or
 * "+7 812 777-77-77" is not filler. Also not the fictional North American
 * numbers 555-01xx and 555-123-4567, and not a masked one ("+351 912
 * XXX-XXX").
 *
 * A vanity number ("1-800-FLOWERS", with an optional "x2" / "ext. 2") counts
 * its letters as digits, with at least three real digits. A number shorter
 * than five is left out of the live site on purpose: the rule cannot tell it
 * from a half-typed placeholder.
 */
/**
 * A template's example business uses the reserved fictional ranges on purpose (US 555-0100…0199, UK Ofcom
 * drama numbers): `"exampleContacts": true` in seo.json keeps them in the JSON-LD and llms.txt so the example is
 * complete. Remix removes the flag when it writes the customer's real contacts. Set by readSeoContext.
 */
let exampleContacts = false

function isRealPhone(value: unknown): value is string {
  const full = text(value)?.trim()
  if (full === undefined || isPlaceholder(full)) return false
  const v = full.replace(/\s*(?:x|ext\.?)\s*\d+$/i, "")
  const digits = digitsOf(v)
  // A masked number ("+351 912 XXX-XXX"): its letters are only x, not a vanity word.
  const letters = v.replace(/[^A-Za-z]/g, "")
  if (letters.length >= 2 && /^x+$/i.test(letters)) return false
  const vanity = /^[+(]?[\d\s().-]+([A-Za-z][A-Za-z-]{2,})$/.exec(v)?.[1]?.replace(/-/g, "").length ?? 0
  if (digits.length < 3 || digits.length + vanity < 5) return false
  if ([0, 1, 2, 3].some((k) => isFillerRun(digits.slice(k)))) return false
  // The fictional 555 numbers belong to North America only (+1, or ten national digits with an optional 1).
  const northAmerican = v.startsWith("+") ? /^1\d{10}$/.test(digits) : /^1?\d{10}$/.test(digits)
  if (exampleContacts && northAmerican && /55501\d\d$/.test(digits)) return true
  return !(northAmerican && /55501\d\d$|5551234567$/.test(digits))
}

/**
 * A well-formed email that is not a placeholder: not an example, `domain.com`
 * or `test.com` address, no `yourdomain.`-style filler domain (exact filler
 * words: `yoursmile.dental` is a real business), no `your@`, `yourname@`,
 * `youremail@` local part (`info@email.com` is a real provider and passes).
 */
function isRealEmail(value: unknown): value is string {
  const v = text(value)?.trim()
  if (v === undefined || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return false
  const at = v.lastIndexOf("@")
  const local = v.slice(0, at).toLowerCase()
  const domain = v.slice(at + 1).toLowerCase()
  if (/^(?:[\w-]+\.)*(?:example\.(?:com|org|net)|domain\.com|test\.com)$/.test(domain)) return false
  if (/^your(?:domain|business|company|site|website|email|name|brand|shop|store)\./.test(domain)) return false
  if (["your", "yourname", "youremail"].includes(local)) return false
  return !isPlaceholder(v)
}

/** A non-empty address that is not a placeholder. */
function isRealAddress(value: unknown): value is string {
  const v = text(value)
  return v !== undefined && v.trim() !== "" && !isPlaceholder(v)
}
// pugi:contact-facts end

/** The only project files this plugin reads, by their fixed place in the project. */
type ProjectFile = "src/content.json" | "src/seo.json" | "public/og.png"

/**
 * Where `file` really is, or undefined when it is missing or resolves outside
 * the project root. The name is one of the fixed ones above, never input; the
 * check is for a symlink: `src/content.json` pointing at a file elsewhere on
 * the build machine would otherwise be read and its text published in the
 * page head and `llms.txt`.
 */
function insideRoot(root: string, file: ProjectFile): string | undefined {
  try {
    const base = realpathSync(root)
    const real = realpathSync(path.resolve(base, file))
    const rel = path.relative(base, real)
    return rel !== "" && rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel) ? real : undefined
  } catch {
    return undefined
  }
}

function readJson<T>(root: string, file: ProjectFile): T | undefined {
  const real = insideRoot(root, file)
  if (!real) return undefined
  try {
    return JSON.parse(readFileSync(real, "utf8")) as T
  } catch {
    return undefined
  }
}

export function normalizeSiteUrl(value: string | undefined): string | undefined {
  const raw = value?.trim()
  if (!raw) return undefined
  try {
    const url = new URL(raw)
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined
    url.search = ""
    url.hash = ""
    return url.toString().replace(/\/+$/, "")
  } catch {
    return undefined
  }
}

/** The context of one build or dev session, read fresh from disk. */
export function readSeoContext(root: string, mode: "build" | "serve", env: NodeJS.ProcessEnv = process.env): SeoContext {
  const content = readJson<Content>(root, "src/content.json") ?? {}
  const seo = readJson<SeoRecord>(root, "src/seo.json") ?? {}
  exampleContacts = (seo as { exampleContacts?: boolean }).exampleContacts === true
  const siteUrl = normalizeSiteUrl(env.PUGI_SITE_URL) ?? normalizeSiteUrl(seo.siteUrl)
  const preview = mode !== "build" || env.PUGI_SANDBOX === "1" || env.PUGI_PREVIEW === "1"
  return {
    content,
    seo,
    ...(siteUrl ? { siteUrl } : {}),
    indexable: !preview && seo.index !== false,
    aiTrain: env.PUGI_AI_TRAIN === "1",
    ogImage: insideRoot(root, "public/og.png") !== undefined,
  }
}

/** The business name: the content's, else the one in the JSON-LD record. */
export function siteName(ctx: SeoContext): string | undefined {
  const fromRecord = typeof ctx.seo.jsonLd?.name === "string" ? (ctx.seo.jsonLd.name as string).trim() : ""
  return ctx.content.name?.trim() || fromRecord || undefined
}

/**
 * The address a page is served at: a listed page is a folder with its own
 * `index.html`, so `/menu` is `/menu/` (the server answers `/menu` with a
 * redirect there). Canonical, `og:url`, JSON-LD and the sitemap name this one.
 */
export function pagePath(page: string): string {
  return page === "/" || page.endsWith("/") || /\.[a-z0-9]+$/i.test(page) ? page : `${page}/`
}

/** This page's own title and description from `pageMeta`, when it has them. */
function pageMetaOf(ctx: SeoContext, page: string): { title?: string; description?: string } {
  const keys = [page, page.replace(/(.)\/$/, "$1"), page.replace(/\/index\.html?$/, "/").replace(/(.)\/$/, "$1"), page.replace(/\.html?$/, "")]
  const key = keys.find((k) => ctx.seo.pageMeta?.[k])
  const meta = key ? ctx.seo.pageMeta?.[key] : undefined
  return meta && typeof meta === "object" ? meta : {}
}

/**
 * The `<title>` and `<meta name="description">` already in the page, else the
 * content's. Plain text either way: the page's own are decoded here and
 * escaped by whoever writes them out.
 */
function titleAndDescription(html: string, ctx: SeoContext, page = "/"): { title: string; description: string } {
  const title = unesc(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "").trim() || undefined
  const description = unesc(/<meta\s+name="description"\s+content="([^"]*)"/.exec(html)?.[1] ?? "").trim()
  const own = pageMetaOf(ctx, page)
  const recordDescription = typeof ctx.seo.jsonLd?.description === "string" ? (ctx.seo.jsonLd.description as string) : ""
  return {
    title: own.title?.trim() || (title && title !== "Web App" ? title : (siteName(ctx) ?? title ?? "")),
    description: own.description?.trim() || description || ctx.content.description || ctx.content.hero?.subline || recordDescription,
  }
}

/**
 * The final document with only real contact facts: a telephone, email or
 * street address that is a placeholder ("Add your phone") never reaches
 * search engines or assistants, whether it came from `content.json` or from
 * the `jsonLd` record. Other address parts stay; the address goes when
 * nothing real is left in it. Applies in every mode.
 */
function withRealContacts(doc: Record<string, unknown>): Record<string, unknown> {
  const out = { ...doc }
  if (out.telephone !== undefined && !isRealPhone(out.telephone)) delete out.telephone
  if (out.email !== undefined && !isRealEmail(out.email)) delete out.email
  const address = out.address
  if (typeof address === "string") {
    if (!isRealAddress(address)) delete out.address
  } else if (address && typeof address === "object") {
    const parts = { ...(address as Record<string, unknown>) }
    if (parts.streetAddress !== undefined && !isRealAddress(parts.streetAddress)) delete parts.streetAddress
    if (Object.keys(parts).every((key) => key.startsWith("@"))) delete out.address
    else out.address = parts
  }
  return out
}

/** The business's JSON-LD with what the content says now: url, image, contact, hours; plus the FAQ page. */
export function jsonLdDocuments(ctx: SeoContext, page = "/"): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = []
  const base = ctx.seo.jsonLd
  if (base && typeof base === "object") {
    const contact = ctx.content.contact ?? {}
    const doc: Record<string, unknown> = { ...base }
    if (ctx.content.name && !doc.name) doc.name = ctx.content.name
    // An unnamed business (the owner has not said what it is called) is not told to search engines by an empty name.
    if (typeof doc.name === "string" && !doc.name.trim()) delete doc.name
    if (ctx.content.description && !doc.description) doc.description = ctx.content.description
    if (ctx.siteUrl) doc.url = `${ctx.siteUrl}${pagePath(page)}`
    if (ctx.siteUrl && ctx.ogImage) doc.image = `${ctx.siteUrl}/og.png`
    // Only real values overlay the record: a slot in content.json never replaces a real value from seo.json.
    // A sample is never told to search engines as this business's contact.
    const marks = ctx.content.samples ?? {}
    if (isRealPhone(contact.phone) && !marks.phone) doc.telephone = contact.phone
    if (isRealEmail(contact.email) && !marks.email) doc.email = contact.email
    if (isRealAddress(contact.address) && !marks.address) {
      const address: Record<string, unknown> = typeof doc.address === "object" && doc.address ? { ...(doc.address as Record<string, unknown>) } : { "@type": "PostalAddress" }
      address.streetAddress = contact.address
      doc.address = address
    }
    if (contact.hours && contact.hours.length > 0) {
      doc.openingHoursSpecification = contact.hours.map((row) => ({
        "@type": "OpeningHoursSpecification",
        dayOfWeek: row.days.map((d) => DAYS[d]).filter(Boolean),
        opens: row.opens,
        closes: row.closes,
      }))
    }
    out.push(withRealContacts(doc))
  }
  for (const extra of ctx.seo.extraJsonLd ?? []) {
    if (!extra || typeof extra !== "object" || Array.isArray(extra) || typeof extra["@type"] !== "string") continue
    out.push(withRealContacts({ "@context": "https://schema.org", ...extra }))
  }
  // A page below home names its place in the site: Home > Menu.
  if (ctx.siteUrl && pagePath(page) !== "/") {
    const name = pageMetaOf(ctx, page).title?.split(/\s+[|\u2014\u2013-]\s+/)[0]?.trim()
    if (name) {
      out.push({
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: siteName(ctx) ?? "Home", item: `${ctx.siteUrl}/` },
          { "@type": "ListItem", position: 2, name, item: `${ctx.siteUrl}${pagePath(page)}` },
        ],
      })
    }
  }
  const faq = (ctx.content.sections ?? []).filter((s) => s.kind === "faq")
  const questions = faq.flatMap((s) => (s.items ?? []) as Array<{ q?: string; a?: string }>).filter((i) => i.q && i.a)
  if (questions.length > 0) {
    out.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: questions.map((i) => ({
        "@type": "Question",
        name: i.q,
        acceptedAnswer: { "@type": "Answer", text: i.a },
      })),
    })
  }
  return out
}

/**
 * Words that tell a reader the site is not real. The og/twitter text is what a
 * stranger sees first, so it never says them unless the site itself is about
 * that (its name says so). The same list is in the engine's seo.ts.
 */
const NOT_REAL = /(?<![\p{L}\p{N}])(?:demo|demos|sample|samples|placeholder|lorem ipsum|mock-?up|test site|демо|пример|образец|заглушка|демонстрац\p{L}*)(?![\p{L}\p{N}])/iu

/** Share text without the sentences that call the site a demo or a sample; undefined when nothing is left. */
export function shareText(text: string | null | undefined, about?: string): string | undefined {
  const clean = text?.trim()
  if (!clean) return undefined
  if (!NOT_REAL.test(clean) || (about && NOT_REAL.test(about))) return clean
  const kept = (clean.match(/[^.!?…]+[.!?…]*\s*/gu) ?? [clean]).filter((s) => !NOT_REAL.test(s)).join("").trim()
  return kept || undefined
}

/** A `<meta>` the head block writes itself (Open Graph, Twitter, robots), whatever the order of its attributes. */
const MANAGED_META = /[ \t]*<meta\b(?=[^>]*\b(?:property|name)\s*=\s*["'](?:og:[^"']*|twitter:[^"']*|robots)["'])[^>]*>[ \t]*\r?\n?/gi
const CANONICAL_LINK = /[ \t]*<link\b(?=[^>]*\brel\s*=\s*["']canonical["'])[^>]*>[ \t]*\r?\n?/gi

/** The image the page itself names for sharing (an `og:image` the agent or the owner wrote), unless it is the default card. */
function ownShareImage(html: string): string | undefined {
  const tag = /<meta\b(?=[^>]*\b(?:property|name)\s*=\s*["'](?:og:image|og:image:url|twitter:image)["'])[^>]*>/i.exec(html)?.[0]
  const value = tag ? /\bcontent\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1]?.trim() : undefined
  if (!value) return undefined
  const pathOnly = value.replace(/^https?:\/\/[^/]+/i, "").split(/[?#]/)[0] ?? ""
  return /^\.?\/*og\.png$/i.test(pathOnly) ? undefined : unesc(value)
}

/**
 * The page without the tags the head block owns: Open Graph, Twitter, robots
 * and canonical written by hand (the agent writes `og:title`, the brand step
 * `og:image`) are replaced by the block, never repeated beside it (Signal
 * Summit, prod 07.11: og:title, og:description and og:image twice each).
 */
export function withoutManagedTags(html: string): string {
  const at = html.indexOf("</head>")
  if (at < 0) return html
  return html.slice(0, at).replace(MANAGED_META, "").replace(CANONICAL_LINK, "") + html.slice(at)
}

/** The usual territory of a language, for `og:locale` (Open Graph wants "uk_UA", not "uk"). */
const OG_LOCALE: Record<string, string> = {
  en: "en_US", uk: "uk_UA", ru: "ru_RU", be: "be_BY", pl: "pl_PL", cs: "cs_CZ", sk: "sk_SK", de: "de_DE",
  fr: "fr_FR", es: "es_ES", pt: "pt_PT", it: "it_IT", nl: "nl_NL", sv: "sv_SE", da: "da_DK", nb: "nb_NO",
  no: "nb_NO", nn: "nn_NO", fi: "fi_FI", et: "et_EE", lv: "lv_LV", lt: "lt_LT", ro: "ro_RO", hu: "hu_HU",
  bg: "bg_BG", el: "el_GR", tr: "tr_TR", hr: "hr_HR", sr: "sr_RS", sl: "sl_SI", mk: "mk_MK", sq: "sq_AL",
  ka: "ka_GE", hy: "hy_AM", az: "az_AZ", kk: "kk_KZ", he: "he_IL", ar: "ar_AR", fa: "fa_IR", hi: "hi_IN",
  ja: "ja_JP", ko: "ko_KR", zh: "zh_CN", vi: "vi_VN", th: "th_TH", id: "id_ID", ms: "ms_MY", ca: "ca_ES",
}
/** Languages with more than one usual territory: the business's own country picks it ("en" in GB is en_GB). */
const OG_REGIONS: Record<string, string[]> = {
  en: ["US", "GB", "IE", "CA", "AU", "NZ", "IN", "ZA", "SG"],
  es: ["ES", "MX", "AR", "CO", "CL", "US"],
  pt: ["PT", "BR"],
  fr: ["FR", "CA", "BE", "CH"],
  de: ["DE", "AT", "CH"],
  nl: ["NL", "BE"],
  it: ["IT", "CH"],
  zh: ["CN", "TW", "HK"],
}

/**
 * The Open Graph locale of a page language: its own region when it names one ("pt-BR" -> "pt_BR"), else the
 * business's country when the language is spoken there (`country` "GB": "en" -> "en_GB"), else the usual one.
 */
export function ogLocale(lang: string, country?: string): string {
  const [first = "", region] = lang.split(/[-_]/)
  const base = first.toLowerCase()
  if (region && /^[A-Za-z]{2}$/.test(region)) return `${base}_${region.toUpperCase()}`
  const c = country?.toUpperCase()
  if (c && OG_REGIONS[base]?.includes(c)) return `${base}_${c}`
  return OG_LOCALE[base] ?? lang.replace("-", "_")
}

/** The business's country (ISO 3166-1) from the schema.org record's address, when it has one. */
export function siteCountry(seo: { jsonLd?: Record<string, unknown> }): string | undefined {
  const country = (seo.jsonLd?.address as { addressCountry?: unknown } | undefined)?.addressCountry
  return typeof country === "string" && /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : undefined
}

/** The head tags for `page`, one line each, between the markers. */
export function seoHeadTags(html: string, ctx: SeoContext, page = "/", pageImage: string | undefined = ownShareImage(html)): string {
  const { title, description: pageDescription } = titleAndDescription(html, ctx, page)
  const about = `${siteName(ctx) ?? ""} ${title}`
  const description = shareText(pageDescription, about) ?? shareText(ctx.content.description, about) ?? shareText(ctx.content.hero?.subline, about) ?? ""
  const lang = ctx.content.lang ?? /<html\s+lang="([^"]*)"/.exec(html)?.[1] ?? "en"
  const url = ctx.siteUrl ? `${ctx.siteUrl}${pagePath(page)}` : undefined
  const named = pageImage
  const ownImage = named && (/^https?:\/\//i.test(named) ? named : ctx.siteUrl ? `${ctx.siteUrl}${named.startsWith("/") ? "" : "/"}${named}` : named)
  const image = ownImage ?? (ctx.ogImage ? (ctx.siteUrl ? `${ctx.siteUrl}/og.png` : "/og.png") : undefined)
  const tags: string[] = [MARK_START]
  tags.push(`<meta name="robots" content="${ctx.indexable ? "index, follow" : "noindex, nofollow"}" />`)
  if (ctx.indexable && url) tags.push(`<link rel="canonical" href="${esc(url)}" />`)
  tags.push(`<meta property="og:type" content="website" />`)
  const name = siteName(ctx)
  if (name) tags.push(`<meta property="og:site_name" content="${esc(name)}" />`)
  if (title) tags.push(`<meta property="og:title" content="${esc(title)}" />`)
  if (description) tags.push(`<meta property="og:description" content="${esc(description)}" />`)
  if (url) tags.push(`<meta property="og:url" content="${esc(url)}" />`)
  tags.push(`<meta property="og:locale" content="${esc(ogLocale(lang, siteCountry(ctx.seo)))}" />`)
  if (image) {
    tags.push(`<meta property="og:image" content="${esc(image)}" />`)
    // The size is known only for the drawn card.
    if (!ownImage) tags.push(`<meta property="og:image:width" content="1200" />`)
    if (!ownImage) tags.push(`<meta property="og:image:height" content="630" />`)
    if (title) tags.push(`<meta property="og:image:alt" content="${esc(title)}" />`)
  }
  tags.push(`<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}" />`)
  if (title) tags.push(`<meta name="twitter:title" content="${esc(title)}" />`)
  if (description) tags.push(`<meta name="twitter:description" content="${esc(description)}" />`)
  if (image) tags.push(`<meta name="twitter:image" content="${esc(image)}" />`)
  const alternates = (ctx.seo.alternates ?? []).filter((a) => a.lang && normalizeSiteUrl(a.url))
  if (ctx.indexable && alternates.length > 0) {
    if (url) tags.push(`<link rel="alternate" hreflang="${esc(lang)}" href="${esc(url)}" />`)
    for (const a of alternates) tags.push(`<link rel="alternate" hreflang="${esc(a.lang)}" href="${esc(a.url)}" />`)
    tags.push(`<link rel="alternate" hreflang="x-default" href="${esc(url ?? alternates[0]!.url)}" />`)
  }
  for (const doc of jsonLdDocuments(ctx, page)) {
    tags.push(`<script type="application/ld+json">${jsonForScript(doc)}</script>`)
  }
  tags.push(MARK_END)
  return tags.join("\n    ")
}

/**
 * JSON inside a `<script>`: every `<`, `>` and `&` as its \\u escape, so no
 * value can close the script or open a tag, whatever the content says.
 */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026")
}

export function withSeoHead(html: string, ctx: SeoContext, page = "/"): string {
  const unmarked = html.replace(new RegExp(`\\s*${MARK_START}[\\s\\S]*?${MARK_END}`), "")
  // Read before the hand-written tags go: an image the page names on purpose is kept.
  const named = ownShareImage(unmarked)
  let stripped = withoutManagedTags(unmarked)
  // The page's own <title> and description: from pageMeta, else the site name
  // in place of the starter's "Web App" and an empty description.
  const { title, description } = titleAndDescription(stripped, ctx, page)
  // Replacer functions, not strings: a replacement string reads `$$`, `$&`
  // and `$'` in the owner's words as patterns ("Cash $$ Deals" became "Cash $ Deals").
  if (title) stripped = stripped.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(title)}</title>`)
  if (description) {
    stripped = /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/.test(stripped)
      ? stripped.replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/, () => `<meta name="description" content="${esc(description)}" />`)
      : stripped.replace("</head>", () => `  <meta name="description" content="${esc(description)}" />\n  </head>`)
  }
  const at = stripped.indexOf("</head>")
  if (at < 0) return stripped
  return `${stripped.slice(0, at)}  ${seoHeadTags(stripped, ctx, page, named)}\n  ${stripped.slice(at)}`
}

/** The pages other than "/" that get their own HTML file: listed in `pages`, folder paths only (no file extension). */
export function ownPages(ctx: SeoContext): string[] {
  return (ctx.seo.pages ?? []).filter(
    (p) =>
      /^\/[A-Za-z0-9_~\-/]*$/.test(p) && p !== "/" && !p.includes("//") && !/\.[a-z0-9]+\/?$/i.test(p) &&
      // The privacy and cookie pages are written by vite-legal.ts, never as a copy of the home page.
      !/^\/(?:privacy|cookies)\/?$/.test(p),
  )
}

/** The site path of an HTML entry Vite is transforming: `/index.html` is `/`, `/menu/index.html` is `/menu/`, `/menu.html` stays. */
export function entryPage(entryPath: string | undefined): string {
  const p = (entryPath ?? "/").split("?")[0] ?? "/"
  if (!p.startsWith("/") || p === "/index.html") return "/"
  return p.replace(/\/index\.html?$/, "/")
}

/** AI search and answer agents: they fetch a page to answer a person and cite it. Always allowed. */
export const AI_SEARCH_BOTS = ["OAI-SearchBot", "ChatGPT-User", "Claude-SearchBot", "Claude-User", "PerplexityBot", "Perplexity-User", "DuckAssistBot", "MistralAI-User"]
/** Crawlers that collect pages to train models: allowed only when the owner chose so. */
export const AI_TRAINING_BOTS = ["GPTBot", "ClaudeBot", "anthropic-ai", "Google-Extended", "Applebot-Extended", "CCBot", "Bytespider", "meta-externalagent", "Amazonbot", "cohere-training-data-crawler", "Diffbot", "MistralAI-Training"]
/** The first line of a robots.txt Pugi wrote; the publish step may rewrite such a file, never the owner's own. */
export const ROBOTS_MARK = "# pugi:ai-policy"

/**
 * robots.txt: everyone may crawl, AI search and answer agents named so an
 * upstream default-deny cannot shut them out, training crawlers per the
 * owner's choice. `Content-Signal` (contentsignals.org) says the same in words.
 */
export function robotsTxt(ctx: SeoContext): string {
  if (!ctx.indexable) return "User-agent: *\nDisallow: /\n"
  const train = ctx.aiTrain === true
  const signal = `Content-Signal: search=yes, ai-input=yes, ai-train=${train ? "yes" : "no"}`
  const lines = [ROBOTS_MARK, "User-agent: *", signal, "Allow: /", ""]
  for (const bot of [...AI_SEARCH_BOTS, ...(train ? AI_TRAINING_BOTS : [])]) lines.push(`User-agent: ${bot}`)
  lines.push(signal, "Allow: /")
  if (!train) {
    lines.push("")
    for (const bot of AI_TRAINING_BOTS) lines.push(`User-agent: ${bot}`)
    lines.push("Disallow: /")
  }
  if (ctx.siteUrl) lines.push("", `Sitemap: ${ctx.siteUrl}/sitemap.xml`)
  return `${lines.join("\n")}\n`
}

/** Undefined without an origin: a sitemap must name absolute URLs. */
export function sitemapXml(ctx: SeoContext, lastmod = new Date().toISOString().slice(0, 10)): string | undefined {
  if (!ctx.siteUrl) return undefined
  const pages = (ctx.seo.pages ?? ["/"]).filter((p) => p.startsWith("/") && !p.startsWith("//"))
  // The site in other languages (seo.json `alternates`, one site per language):
  // the home URL lists them as hreflang alternates, as its <head> does.
  const alternates = (ctx.seo.alternates ?? []).filter((a) => a.lang && normalizeSiteUrl(a.url))
  const lang = ctx.content.lang ?? "en"
  const hreflang = (loc: string) =>
    alternates.length === 0
      ? ""
      : [
          `\n    <xhtml:link rel="alternate" hreflang="${esc(lang)}" href="${esc(loc)}" />`,
          ...alternates.map((a) => `\n    <xhtml:link rel="alternate" hreflang="${esc(a.lang)}" href="${esc(a.url)}" />`),
          `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${esc(loc)}" />`,
        ].join("")
  const urls = (pages.length > 0 ? pages : ["/"]).map((p) => {
    const loc = `${ctx.siteUrl}${pagePath(p)}`
    return `  <url>\n    <loc>${esc(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>${pagePath(p) === "/" ? hreflang(loc) : ""}\n  </url>`
  })
  const ns = alternates.length > 0 ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : ""
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${ns}>\n${urls.join("\n")}\n</urlset>\n`
}

/** llms.txt (https://llmstxt.org): the site in Markdown, for the assistants that read it. */
export function llmsTxt(ctx: SeoContext): string {
  const c = ctx.content
  const lines: string[] = [`# ${siteName(ctx) ?? "This site"}`]
  if (c.description) lines.push("", `> ${c.description}`)
  if (c.hero?.headline) lines.push("", c.hero.headline, ...(c.hero.subline ? [c.hero.subline] : []))
  const sections = (c.sections ?? []).filter((s) => s.title)
  if (sections.length > 0) {
    lines.push("", "## Sections")
    for (const s of sections) {
      const link = ctx.siteUrl && s.id ? `${ctx.siteUrl}/#${s.id}` : s.id ? `/#${s.id}` : undefined
      lines.push(`- ${link ? `[${s.title}](${link})` : s.title}${s.intro ? `: ${s.intro}` : ""}`)
    }
  }
  const contact = c.contact
  const address = isRealAddress(contact?.address) && !c.samples?.address ? contact?.address : undefined
  const phone = isRealPhone(contact?.phone) && !c.samples?.phone ? contact?.phone : undefined
  const email = isRealEmail(contact?.email) && !c.samples?.email ? contact?.email : undefined
  if (contact && (email || phone || address)) {
    lines.push("", `## ${contact.title ?? "Contact"}`)
    if (address) lines.push(`- Address: ${address}`)
    if (phone) lines.push(`- Phone: ${phone}`)
    if (email) lines.push(`- Email: ${email}`)
  }
  const pages = ownPages(ctx).filter((p) => pageMetaOf(ctx, p).title)
  if (pages.length > 0) {
    lines.push("", "## Pages")
    for (const p of pages) {
      const meta = pageMetaOf(ctx, p)
      lines.push(`- [${meta.title}](${ctx.siteUrl ? `${ctx.siteUrl}${pagePath(p)}` : pagePath(p)})${meta.description ? `: ${meta.description}` : ""}`)
    }
  }
  if (ctx.siteUrl) lines.push("", `Site: ${ctx.siteUrl}`)
  return `${lines.join("\n")}\n`
}

const NOINDEX_HEADER = { "X-Robots-Tag": "noindex, nofollow" }
/** Where the publish server reads the IndexNow key from the live site. */
export const INDEXNOW_WELL_KNOWN = ".well-known/indexnow-key.txt"

/**
 * `src/content.json` as the published bundle may carry it: a phone, email or
 * address that is a placeholder is left out. Without this the bundle ships the placeholder text
 * even though the page never shows it. Anything that is not the expected JSON
 * is returned untouched.
 */
export function contentForVisitors(text: string): string {
  try {
    const content = JSON.parse(text) as { contact?: Record<string, unknown> }
    const contact = content.contact
    if (!contact || typeof contact !== "object" || Array.isArray(contact)) return text
    const next = { ...contact }
    if (next.phone !== undefined && !isRealPhone(next.phone)) delete next.phone
    if (next.email !== undefined && !isRealEmail(next.email)) delete next.email
    if (next.address !== undefined && !isRealAddress(next.address)) delete next.address
    // The form stays without an email: messages reach the owner through Pugi (src/lib/site-form.ts).
    return JSON.stringify({ ...content, contact: next })
  } catch {
    return text
  }
}

/** The facts the privacy and cookie pages are filled from: only real, non-sample contacts. */
export function legalFacts(ctx: SeoContext, builtHtml: string, env: NodeJS.ProcessEnv = process.env): Parameters<typeof writeLegalPages>[1] {
  const c = ctx.content.contact ?? {}
  const s = ctx.content.samples ?? {}
  const ld = (ctx.seo.jsonLd ?? {}) as Record<string, unknown>
  const ldAddress = ld.address && typeof ld.address === "object" ? (ld.address as Record<string, unknown>) : undefined
  const pick = (own: unknown, sample: boolean | undefined, ok: (v: unknown) => v is string, fallback: unknown) =>
    !sample && ok(own) ? own : ok(fallback) ? fallback : undefined
  // A city alone is not an address anyone can write to: the record's address counts only with a street.
  const street = typeof ldAddress?.streetAddress === "string" ? ldAddress.streetAddress : undefined
  const address = pick(c.address, s.address, isRealAddress, street ? [street, ldAddress?.addressLocality].filter((v) => typeof v === "string" && v).join(", ") : undefined)
  const ga4 = ga4Id(ctx.seo, env)
  return {
    // The built page's title is HTML; the legal pages escape the name themselves.
    name: siteName(ctx) ?? (unesc(/<title>([^<]*)<\/title>/.exec(builtHtml)?.[1] ?? "").trim() || "This website"),
    lang: ctx.content.lang ?? /<html\s+lang="([^"]*)"/.exec(builtHtml)?.[1] ?? "en",
    ...(pick(c.email, s.email, isRealEmail, ld.email) ? { email: pick(c.email, s.email, isRealEmail, ld.email) } : {}),
    ...(pick(c.phone, s.phone, isRealPhone, ld.telephone) ? { phone: pick(c.phone, s.phone, isRealPhone, ld.telephone) } : {}),
    ...(address ? { address } : {}),
    ...(ctx.siteUrl ? { siteUrl: ctx.siteUrl } : {}),
    ...(ga4 ? { ga4 } : {}),
    updated: new Date().toISOString().slice(0, 10),
  }
}

export function pugiSeo(): Plugin {
  let root = process.cwd()
  let mode: "build" | "serve" = "build"
  return {
    name: "pugi-seo",
    config(_config, env) {
      mode = env.command === "build" ? "build" : "serve"
      // The published build, and only it, sends contact forms (src/lib/site-form.ts);
      // the preview tells the visitor so instead of pretending.
      const published = mode === "build" && process.env.PUGI_SANDBOX !== "1" && process.env.PUGI_PREVIEW !== "1"
      // The dev server and `vite preview` are previews by definition.
      return {
        server: { headers: NOINDEX_HEADER },
        preview: { headers: NOINDEX_HEADER },
        define: { "import.meta.env.VITE_PUGI_PUBLISHED": JSON.stringify(published ? "1" : "") },
      }
    },
    configResolved(config) {
      root = config.root
    },
    // The built site (the dev server keeps the owner's marked slots): no placeholder contact in the bundle.
    enforce: "pre",
    transform(code, id) {
      // Vite ids use forward slashes on every platform.
      if (mode !== "build" || !(id.split("?")[0] ?? "").endsWith("/src/content.json")) return undefined
      return { code: contentForVisitors(code), map: null }
    },
    transformIndexHtml(html, hook) {
      const ctx = readSeoContext(root, mode)
      const tag = consentTag(ga4Id(ctx.seo))
      // A multi-page build transforms each entry: each gets its own page's head.
      const out = withSeoHead(html, ctx, entryPage(hook?.path))
      return tag && !out.includes("/pugi-consent.js") ? out.replace("</head>", `  ${tag}\n  </head>`) : out
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? "").split("?")[0]
        if (url === "/pugi-consent.js") {
          const ctx = readSeoContext(root, "serve")
          const ga4 = ga4Id(ctx.seo)
          if (!ga4) return next()
          res.setHeader("Content-Type", "text/javascript; charset=utf-8")
          res.end(consentScript(ga4, ctx.content.lang ?? "en"))
          return
        }
        if (url !== "/robots.txt" && url !== "/llms.txt") return next()
        const ctx = readSeoContext(root, "serve")
        res.setHeader("Content-Type", "text/plain; charset=utf-8")
        res.end(url === "/robots.txt" ? robotsTxt(ctx) : llmsTxt(ctx))
      })
    },
    generateBundle() {
      const ctx = readSeoContext(root, "build")
      this.emitFile({ type: "asset", fileName: "robots.txt", source: robotsTxt(ctx) })
      this.emitFile({ type: "asset", fileName: "llms.txt", source: llmsTxt(ctx) })
      const sitemap = ctx.indexable ? sitemapXml(ctx) : undefined
      if (sitemap) this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemap })
      else if (ctx.indexable) this.warn("sitemap.xml not written: set PUGI_SITE_URL (or siteUrl in src/seo.json) to the site's origin")
      // The IndexNow key file at its own name (the protocol), and at a fixed
      // well-known path so the publish server can read the key off the live
      // site and ping without a copy of this project. Only on an indexable build.
      const key = ctx.seo.indexNowKey
      if (ctx.indexable && key && /^[A-Za-z0-9-]{8,128}$/.test(key)) {
        this.emitFile({ type: "asset", fileName: `${key}.txt`, source: key })
        this.emitFile({ type: "asset", fileName: INDEXNOW_WELL_KNOWN, source: key })
      }
      const ga4 = ga4Id(ctx.seo)
      if (ga4) this.emitFile({ type: "asset", fileName: "pugi-consent.js", source: consentScript(ga4, ctx.content.lang ?? "en") })
    },
    // After the files are on disk: one HTML file per listed page with its own
    // head, and the privacy and cookie pages filled from the finished build.
    writeBundle(options) {
      const outDir = options.dir ?? path.resolve(root, "dist")
      const indexPath = path.join(outDir, "index.html")
      if (!existsSync(indexPath)) return
      const ctx = readSeoContext(root, "build")
      const built = readFileSync(indexPath, "utf8")
      for (const page of ownPages(ctx)) {
        const dir = path.join(outDir, ...page.split("/").filter(Boolean))
        if (!path.resolve(dir).startsWith(path.resolve(outDir) + path.sep)) continue
        // A page the build already made (a multi-page build's own HTML) is left as it is.
        if (existsSync(path.join(dir, "index.html")) || existsSync(`${dir}.html`)) continue
        mkdirSync(dir, { recursive: true })
        writeFileSync(path.join(dir, "index.html"), withSeoHead(built, ctx, page))
      }
      // A failure here fails the build: a site whose banner links to a policy that was not written must not go live.
      try {
        writeLegalPages(outDir, legalFacts(ctx, built))
      } catch (err) {
        this.error(`privacy and cookie pages could not be written to ${outDir}: ${err instanceof Error ? err.message : String(err)}`)
      }
    },
  }
}
