/**
 * Privacy policy, cookie policy and the consent banner, generated at build
 * time from what the site really uses. No dependency; keep this file as it is.
 *
 * What it writes on every build (vite-seo.ts calls it):
 *   - `/privacy/` and `/cookies/`: plain pages in the site's language (English,
 *     Russian, Ukrainian, Spanish and German; English otherwise), filled from
 *     the business details in `src/seo.json` / `src/content.json` and from the
 *     services found in the built site (web fonts, maps, video, payments, the
 *     contact form, analytics). Each page says it was prepared from a template
 *     for the owner to review: it is not legal advice.
 *   - `/pugi-consent.js` and a `<script>` for it, ONLY when the site has
 *     analytics (`"analytics": { "ga4": "G-..." }` in `src/seo.json`, or
 *     `PUGI_GA4_ID` at build). The banner asks first; analytics loads only after
 *     the visitor accepts, and the choice is kept in the browser
 *     (localStorage), not in a cookie. Without analytics there is no banner,
 *     because the site sets no cookies.
 *
 * Add analytics through `src/seo.json`, never as a tag in `index.html`: a tag
 * there tracks visitors before they agree.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs"
import path from "node:path"

export interface LegalFacts {
  name: string
  lang: string
  email?: string
  phone?: string
  address?: string
  siteUrl?: string
  ga4?: string
  /** YYYY-MM-DD the pages were generated. */
  updated: string
}

export interface LegalServices {
  fonts: boolean
  maps: boolean
  video: boolean
  payments: boolean
  forms: boolean
  analytics: boolean
}

const GA4 = /^G-[A-Z0-9]{4,16}$/

/** A GA4 id from the record or the build environment; undefined when it is not one. */
export function ga4Id(record: unknown, env: NodeJS.ProcessEnv = process.env): string | undefined {
  const fromEnv = env.PUGI_GA4_ID?.trim()
  if (fromEnv && GA4.test(fromEnv)) return fromEnv
  const a = record && typeof record === "object" ? (record as { analytics?: { ga4?: unknown } }).analytics : undefined
  const id = typeof a?.ga4 === "string" ? a.ga4.trim() : ""
  return GA4.test(id) ? id : undefined
}

/** The services a built site talks to, read from its HTML and scripts. */
export function detectServices(code: string, ga4?: string): LegalServices {
  return {
    fonts: /fonts\.(googleapis|gstatic)\.com|use\.typekit\.net|fonts\.bunny\.net/.test(code),
    maps: /google\.[a-z.]+\/maps|maps\.googleapis\.com|openstreetmap\.org|api\.mapbox\.com|tile\.openstreetmap/.test(code),
    video: /youtube(-nocookie)?\.com\/embed|player\.vimeo\.com/.test(code),
    payments: /js\.stripe\.com|checkout\.stripe\.com|paypal\.com\/sdk|buy\.stripe\.com/.test(code),
    forms: /site-forms\/v1\/submit/.test(code),
    analytics: Boolean(ga4),
  }
}

type Section = { h: string; p: string[] }
type Doc = { title: string; note: string; updated: string; back: string; settings: string; sections: Section[] }

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")

type Lang = "en" | "ru" | "uk" | "es" | "de"
const LANGS: readonly Lang[] = ["en", "ru", "uk", "es", "de"]

function langOf(lang: string): Lang {
  const base = (lang || "en").toLowerCase().split("-")[0] as Lang
  return LANGS.includes(base) ? base : "en"
}

/** Words per language. Facts are inserted by the caller, escaped. */
const T = {
  en: {
    viaForm: "the contact form on this site",
    privacy: "Privacy policy", cookies: "Cookie policy", back: "Back to the site", updated: "Last updated", settings: "Change cookie settings",
    note: "This page was prepared from a template from the details and services of this site. The site owner reviews and completes it; it is not legal advice.",
    who: "Who we are", whoP: (n: string, c: string) => `This website is run by ${n}.${c ? ` Contact: ${c}.` : ""}`,
    collect: "What we collect", visit: "When you visit, the hosting provider receives technical data your browser sends (IP address, browser, pages requested, time). It is used to deliver the site and keep it secure and is kept for a limited time.",
    formP: "When you send a message through a form on this site, we receive what you write (for example your name, email or phone and the message) and use it only to answer you.",
    providers: "Services that process data for us",
    host: "Pugi Inc. hosts this website; traffic passes through Cloudflare, Inc., which protects and delivers it.",
    fontsP: "Fonts are loaded from Google Fonts (Google LLC), which receives your IP address.",
    mapsP: "Maps are shown by an external map provider, which receives your IP address when the map loads.",
    videoP: "Videos are embedded from an external video platform, which receives your IP address and may set cookies when you play a video.",
    payP: "Payments are processed by the payment provider; we do not store card details.",
    gaP: "With your consent, Google Analytics (Google LLC) measures how the site is used. It is off until you accept.",
    rights: "Your rights", rightsP: "You can ask what data we hold about you, ask us to correct or delete it, and object to its use. Write to us using the contact above. You may also complain to your data protection authority.",
    cookiesWhat: "What we store in your browser",
    noCookies: "This site sets no cookies of its own and uses no tracking.",
    consentP: "Your cookie choice is stored in your browser (local storage) so we do not ask again.",
    gaCookies: "If you accept analytics, Google Analytics sets cookies (_ga, _ga_*) for up to 2 years to count visits. If you decline, none are set.",
    thirdCookies: "Embedded content from other services (maps, videos, payments) may set its own cookies under their policies.",
  },
  ru: {
    viaForm: "форма обратной связи на этом сайте",
    privacy: "Политика конфиденциальности", cookies: "Политика cookie", back: "Вернуться на сайт", updated: "Обновлено", settings: "Изменить настройки cookie",
    note: "Эта страница подготовлена по шаблону на основе данных и сервисов этого сайта. Владелец сайта проверяет и дополняет её; это не юридическая консультация.",
    who: "Кто мы", whoP: (n: string, c: string) => `Этим сайтом управляет ${n}.${c ? ` Контакты: ${c}.` : ""}`,
    collect: "Что мы собираем", visit: "Когда вы открываете сайт, хостинг получает технические данные от вашего браузера (IP-адрес, браузер, страницы, время). Они нужны, чтобы показывать сайт и защищать его, и хранятся ограниченное время.",
    formP: "Когда вы отправляете сообщение через форму на сайте, мы получаем то, что вы написали (например, имя, email или телефон и текст), и используем это только чтобы ответить вам.",
    providers: "Сервисы, которые обрабатывают данные для нас",
    host: "Сайт размещён у Pugi Inc.; трафик проходит через Cloudflare, Inc., которая защищает и доставляет его.",
    fontsP: "Шрифты загружаются из Google Fonts (Google LLC), которой передаётся ваш IP-адрес.",
    mapsP: "Карты показывает внешний картографический сервис; при загрузке карты он получает ваш IP-адрес.",
    videoP: "Видео встроено с внешней видеоплатформы; она получает ваш IP-адрес и может установить cookie, когда вы запускаете видео.",
    payP: "Платежи обрабатывает платёжный сервис; данные карт мы не храним.",
    gaP: "С вашего согласия Google Analytics (Google LLC) измеряет, как используется сайт. Без согласия он выключен.",
    rights: "Ваши права", rightsP: "Вы можете узнать, какие данные о вас у нас есть, попросить исправить или удалить их и возразить против их использования. Напишите нам по контактам выше. Вы также можете обратиться в орган по защите данных.",
    cookiesWhat: "Что мы храним в вашем браузере",
    noCookies: "Этот сайт не устанавливает собственных cookie и не использует отслеживание.",
    consentP: "Ваш выбор по cookie хранится в браузере (local storage), чтобы не спрашивать снова.",
    gaCookies: "Если вы разрешите аналитику, Google Analytics установит cookie (_ga, _ga_*) сроком до 2 лет для подсчёта посещений. Если откажетесь, они не устанавливаются.",
    thirdCookies: "Встроенный контент других сервисов (карты, видео, платежи) может устанавливать свои cookie по их правилам.",
  },
  uk: {
    viaForm: "форма зворотного зв’язку на цьому сайті",
    privacy: "Політика конфіденційності", cookies: "Політика cookie", back: "Повернутися на сайт", updated: "Оновлено", settings: "Змінити налаштування cookie",
    note: "Цю сторінку підготовлено за шаблоном на основі даних і сервісів цього сайту. Власник сайту перевіряє та доповнює її; це не юридична консультація.",
    who: "Хто ми", whoP: (n: string, c: string) => `Цим сайтом керує ${n}.${c ? ` Контакти: ${c}.` : ""}`,
    collect: "Що ми збираємо", visit: "Коли ви відкриваєте сайт, хостинг отримує технічні дані від вашого браузера (IP-адреса, браузер, сторінки, час). Вони потрібні, щоб показувати сайт і захищати його, і зберігаються обмежений час.",
    formP: "Коли ви надсилаєте повідомлення через форму на сайті, ми отримуємо те, що ви написали (наприклад, ім’я, email або телефон і текст), і використовуємо це лише щоб відповісти вам.",
    providers: "Сервіси, які обробляють дані для нас",
    host: "Сайт розміщено в Pugi Inc.; трафік проходить через Cloudflare, Inc., яка захищає та доставляє його.",
    fontsP: "Шрифти завантажуються з Google Fonts (Google LLC), якій передається ваша IP-адреса.",
    mapsP: "Карти показує зовнішній картографічний сервіс; під час завантаження карти він отримує вашу IP-адресу.",
    videoP: "Відео вбудовано із зовнішньої відеоплатформи; вона отримує вашу IP-адресу і може встановити cookie, коли ви запускаєте відео.",
    payP: "Платежі обробляє платіжний сервіс; дані карток ми не зберігаємо.",
    gaP: "За вашою згодою Google Analytics (Google LLC) вимірює, як використовується сайт. Без згоди він вимкнений.",
    rights: "Ваші права", rightsP: "Ви можете дізнатися, які дані про вас у нас є, попросити виправити чи видалити їх і заперечити проти їх використання. Напишіть нам за контактами вище. Ви також можете звернутися до органу із захисту даних.",
    cookiesWhat: "Що ми зберігаємо у вашому браузері",
    noCookies: "Цей сайт не встановлює власних cookie і не використовує відстеження.",
    consentP: "Ваш вибір щодо cookie зберігається в браузері (local storage), щоб не питати знову.",
    gaCookies: "Якщо ви дозволите аналітику, Google Analytics встановить cookie (_ga, _ga_*) строком до 2 років для підрахунку відвідувань. Якщо відмовитеся, вони не встановлюються.",
    thirdCookies: "Вбудований контент інших сервісів (карти, відео, платежі) може встановлювати власні cookie за їхніми правилами.",
  },
  es: {
    viaForm: "el formulario de contacto de este sitio",
    privacy: "Política de privacidad", cookies: "Política de cookies", back: "Volver al sitio", updated: "Última actualización", settings: "Cambiar la configuración de cookies",
    note: "Esta página se ha preparado a partir de una plantilla con los datos y servicios de este sitio. El titular del sitio la revisa y la completa; no es asesoramiento jurídico.",
    who: "Quiénes somos", whoP: (n: string, c: string) => `Este sitio web lo gestiona ${n}.${c ? ` Contacto: ${c}.` : ""}`,
    collect: "Qué datos recogemos", visit: "Cuando visitas el sitio, el proveedor de alojamiento recibe datos técnicos que envía tu navegador (dirección IP, navegador, páginas, hora). Se usan para mostrar el sitio y protegerlo, y se conservan un tiempo limitado.",
    formP: "Cuando envías un mensaje con un formulario del sitio, recibimos lo que escribes (por ejemplo tu nombre, correo o teléfono y el mensaje) y lo usamos solo para responderte.",
    providers: "Servicios que tratan datos por nosotros",
    host: "Pugi Inc. aloja este sitio; el tráfico pasa por Cloudflare, Inc., que lo protege y lo entrega.",
    fontsP: "Las fuentes se cargan desde Google Fonts (Google LLC), que recibe tu dirección IP.",
    mapsP: "Los mapas los muestra un proveedor externo, que recibe tu dirección IP al cargar el mapa.",
    videoP: "Los vídeos se insertan desde una plataforma externa, que recibe tu dirección IP y puede instalar cookies al reproducirlos.",
    payP: "Los pagos los procesa el proveedor de pagos; no guardamos datos de tarjetas.",
    gaP: "Con tu consentimiento, Google Analytics (Google LLC) mide cómo se usa el sitio. Está desactivado hasta que aceptes.",
    rights: "Tus derechos", rightsP: "Puedes pedir qué datos tenemos sobre ti, solicitar que los corrijamos o eliminemos y oponerte a su uso. Escríbenos al contacto indicado arriba. También puedes reclamar ante tu autoridad de protección de datos.",
    cookiesWhat: "Qué guardamos en tu navegador",
    noCookies: "Este sitio no instala cookies propias ni usa seguimiento.",
    consentP: "Tu elección sobre cookies se guarda en tu navegador (almacenamiento local) para no volver a preguntarte.",
    gaCookies: "Si aceptas la analítica, Google Analytics instala cookies (_ga, _ga_*) durante un máximo de 2 años para contar visitas. Si la rechazas, no se instala ninguna.",
    thirdCookies: "El contenido insertado de otros servicios (mapas, vídeos, pagos) puede instalar sus propias cookies según sus políticas.",
  },
  de: {
    viaForm: "das Kontaktformular auf dieser Website",
    privacy: "Datenschutzerklärung", cookies: "Cookie-Richtlinie", back: "Zurück zur Website", updated: "Zuletzt aktualisiert", settings: "Cookie-Einstellungen ändern",
    note: "Diese Seite wurde aus einer Vorlage mit den Angaben und Diensten dieser Website erstellt. Der Inhaber prüft und ergänzt sie; sie ist keine Rechtsberatung.",
    who: "Wer wir sind", whoP: (n: string, c: string) => `Diese Website wird von ${n} betrieben.${c ? ` Kontakt: ${c}.` : ""}`,
    collect: "Welche Daten wir erheben", visit: "Beim Besuch erhält der Hosting-Anbieter technische Daten, die Ihr Browser sendet (IP-Adresse, Browser, aufgerufene Seiten, Zeit). Sie dienen der Auslieferung und Sicherheit der Website und werden begrenzt gespeichert.",
    formP: "Wenn Sie über ein Formular eine Nachricht senden, erhalten wir Ihre Angaben (z. B. Name, E-Mail oder Telefon und die Nachricht) und nutzen sie nur, um Ihnen zu antworten.",
    providers: "Dienste, die Daten für uns verarbeiten",
    host: "Pugi Inc. hostet diese Website; der Datenverkehr läuft über Cloudflare, Inc., die ihn schützt und ausliefert.",
    fontsP: "Schriften werden von Google Fonts (Google LLC) geladen, das Ihre IP-Adresse erhält.",
    mapsP: "Karten zeigt ein externer Kartendienst an, der beim Laden der Karte Ihre IP-Adresse erhält.",
    videoP: "Videos sind von einer externen Plattform eingebettet, die Ihre IP-Adresse erhält und beim Abspielen Cookies setzen kann.",
    payP: "Zahlungen wickelt der Zahlungsanbieter ab; Kartendaten speichern wir nicht.",
    gaP: "Mit Ihrer Einwilligung misst Google Analytics (Google LLC) die Nutzung der Website. Ohne Einwilligung ist es aus.",
    rights: "Ihre Rechte", rightsP: "Sie können Auskunft über Ihre Daten verlangen, deren Berichtigung oder Löschung fordern und der Nutzung widersprechen. Schreiben Sie uns über den Kontakt oben. Sie können sich auch bei Ihrer Datenschutzbehörde beschweren.",
    cookiesWhat: "Was wir in Ihrem Browser speichern",
    noCookies: "Diese Website setzt keine eigenen Cookies und nutzt kein Tracking.",
    consentP: "Ihre Cookie-Auswahl wird in Ihrem Browser (Local Storage) gespeichert, damit wir nicht erneut fragen.",
    gaCookies: "Wenn Sie Analyse zulassen, setzt Google Analytics Cookies (_ga, _ga_*) für bis zu 2 Jahre, um Besuche zu zählen. Lehnen Sie ab, werden keine gesetzt.",
    thirdCookies: "Eingebettete Inhalte anderer Dienste (Karten, Videos, Zahlungen) können nach deren Richtlinien eigene Cookies setzen.",
  },
} satisfies Record<Lang, unknown>

function contactLine(f: LegalFacts, s: LegalServices): string {
  const direct = [f.email, f.phone, f.address].filter(Boolean).join(", ")
  return direct || (s.forms ? T[langOf(f.lang)].viaForm : "")
}

export function privacyDoc(f: LegalFacts, s: LegalServices): Doc {
  const t = T[langOf(f.lang)]
  const used: string[] = [t.host]
  if (s.fonts) used.push(t.fontsP)
  if (s.maps) used.push(t.mapsP)
  if (s.video) used.push(t.videoP)
  if (s.payments) used.push(t.payP)
  if (s.analytics) used.push(t.gaP)
  return {
    title: t.privacy, note: t.note, updated: `${t.updated}: ${f.updated}`, back: t.back, settings: t.settings,
    sections: [
      { h: t.who, p: [t.whoP(f.name, contactLine(f, s))] },
      { h: t.collect, p: [t.visit, ...(s.forms ? [t.formP] : [])] },
      { h: t.providers, p: used },
      { h: t.rights, p: [t.rightsP] },
    ],
  }
}

export function cookiesDoc(f: LegalFacts, s: LegalServices): Doc {
  const t = T[langOf(f.lang)]
  const p = s.analytics ? [t.consentP, t.gaCookies] : [t.noCookies]
  if (s.maps || s.video || s.payments) p.push(t.thirdCookies)
  return {
    title: t.cookies, note: t.note, updated: `${t.updated}: ${f.updated}`, back: t.back, settings: t.settings,
    sections: [{ h: t.cookiesWhat, p }, { h: t.who, p: [t.whoP(f.name, contactLine(f, s))] }],
  }
}

/** One standalone page: no site script, so it renders anywhere and passes a strict CSP. */
export function legalPage(f: LegalFacts, doc: Doc, opts: { canonical?: string; consentScript: boolean; settingsButton: boolean }): string {
  const lang = esc(f.lang || "en")
  const body = doc.sections
    .map((s) => `<h2>${esc(s.h)}</h2>\n${s.p.map((x) => `<p>${esc(x)}</p>`).join("\n")}`)
    .join("\n")
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(doc.title)} · ${esc(f.name)}</title>
<meta name="description" content="${esc(`${doc.title}: ${f.name}`)}" />
${LEGAL_MARK}
${opts.canonical ? `<link rel="canonical" href="${esc(opts.canonical)}" />\n` : ""}<style>body{margin:0;font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;color:#1a1a1a;background:#fff}main{max-width:44rem;margin:0 auto;padding:3rem 1.25rem 4rem}h1{font-size:2rem;line-height:1.2;margin:0 0 .5rem}h2{font-size:1.2rem;margin:2rem 0 .5rem}.note{background:#f4f4f5;border-radius:.5rem;padding:.75rem 1rem;font-size:.9rem;color:#52525b}.meta{color:#71717a;font-size:.9rem}a{color:inherit}button{font:inherit;padding:.5rem 1rem;border-radius:.5rem;border:1px solid #d4d4d8;background:#fff;cursor:pointer}@media(prefers-color-scheme:dark){body{background:#111;color:#eee}.note{background:#1f1f22;color:#a1a1aa}button{background:#1f1f22;color:#eee;border-color:#3f3f46}}</style>
${opts.consentScript ? `<script src="/pugi-consent.js" defer></script>\n` : ""}</head>
<body>
<main>
<p><a href="/">← ${esc(doc.back)}</a></p>
<h1>${esc(doc.title)}</h1>
<p class="meta">${esc(f.name)} · ${esc(doc.updated)}</p>
<p class="note" data-pugi-legal-template>${esc(doc.note)}</p>
${body}
${opts.settingsButton ? `<p><button type="button" data-pugi-consent-open>${esc(doc.settings)}</button></p>\n` : ""}</main>
</body>
</html>
`
}

const BANNER_WORDS: Record<Lang, { text: string; accept: string; decline: string; more: string }> = {
  en: { text: "We would like to measure how this site is used with analytics cookies. Nothing is set unless you accept.", accept: "Accept", decline: "Decline", more: "Cookie policy" },
  ru: { text: "Мы хотели бы измерять, как используется сайт, с помощью cookie аналитики. Без вашего согласия ничего не устанавливается.", accept: "Принять", decline: "Отклонить", more: "Политика cookie" },
  uk: { text: "Ми хотіли б вимірювати, як використовується сайт, за допомогою cookie аналітики. Без вашої згоди нічого не встановлюється.", accept: "Прийняти", decline: "Відхилити", more: "Політика cookie" },
  es: { text: "Nos gustaría medir cómo se usa este sitio con cookies de analítica. No se instala nada si no aceptas.", accept: "Aceptar", decline: "Rechazar", more: "Política de cookies" },
  de: { text: "Wir möchten mit Analyse-Cookies messen, wie diese Website genutzt wird. Ohne Ihre Zustimmung wird nichts gesetzt.", accept: "Akzeptieren", decline: "Ablehnen", more: "Cookie-Richtlinie" },
}

/**
 * The banner script. Plain browser JavaScript, no inline code anywhere, so a
 * strict Content-Security-Policy allows it. Analytics loads only on "granted".
 */
export function consentScript(ga4: string, lang: string): string {
  const w = BANNER_WORDS[langOf(lang)]
  return `(function(){"use strict";
var KEY="pugi-consent",ID=${JSON.stringify(ga4)},W=${JSON.stringify(w)};
function get(){try{return localStorage.getItem(KEY)}catch(e){return null}}
function set(v){try{localStorage.setItem(KEY,v)}catch(e){}}
var loaded=false;
function load(){if(loaded||!/^G-[A-Z0-9]{4,16}$/.test(ID))return;loaded=true;window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments)};window.gtag("consent","default",{ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied",analytics_storage:"granted"});window.gtag("js",new Date());window.gtag("config",ID,{anonymize_ip:true});var s=document.createElement("script");s.async=true;s.src="https://www.googletagmanager.com/gtag/js?id="+encodeURIComponent(ID);document.head.appendChild(s)}
function close(el){if(el&&el.parentNode)el.parentNode.removeChild(el)}
function banner(){if(document.getElementById("pugi-consent"))return;var d=document.createElement("div");d.id="pugi-consent";d.setAttribute("role","dialog");d.setAttribute("aria-live","polite");d.setAttribute("aria-label",W.more);
d.style.cssText="position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483646;max-width:36rem;margin:0 auto;padding:16px;border-radius:12px;background:#fff;color:#1a1a1a;box-shadow:0 8px 30px rgba(0,0,0,.18);font:14px/1.5 system-ui,sans-serif";
var p=document.createElement("p");p.style.margin="0 0 12px";p.textContent=W.text+" ";var a=document.createElement("a");a.href="/cookies/";a.textContent=W.more;a.style.color="inherit";p.appendChild(a);d.appendChild(p);
var row=document.createElement("div");row.style.cssText="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end";
function btn(label,primary,fn){var b=document.createElement("button");b.type="button";b.textContent=label;b.style.cssText="font:inherit;padding:8px 16px;border-radius:8px;cursor:pointer;border:1px solid #1a1a1a;"+(primary?"background:#1a1a1a;color:#fff":"background:#fff;color:#1a1a1a");b.addEventListener("click",fn);row.appendChild(b);return b}
btn(W.decline,false,function(){set("denied");close(d)});var ok=btn(W.accept,true,function(){set("granted");close(d);load()});d.appendChild(row);document.body.appendChild(d);try{ok.focus({preventScroll:true})}catch(e){}}
function start(){var v=get();if(v==="granted")load();else if(v!=="denied")banner();
document.addEventListener("click",function(e){var t=e.target;if(t&&t.closest&&t.closest("[data-pugi-consent-open]")){e.preventDefault();var was=get();set("");if(was==="granted"){location.reload();return}banner()}})}
window.pugiConsent={open:function(){banner()},state:get};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",start);else start()})();
`
}

/** Every file of a build output whose text says what the site loads. */
function builtCode(dir: string): string {
  const parts: string[] = []
  const walk = (d: string, depth: number) => {
    if (depth > 6 || parts.length > 400) return
    for (const name of readdirSync(d)) {
      const full = path.join(d, name)
      const st = statSync(full)
      if (st.isDirectory()) walk(full, depth + 1)
      else if (/\.(html|js|mjs|css)$/.test(name) && st.size < 8_000_000) parts.push(readFileSync(full, "utf8"))
    }
  }
  if (existsSync(dir)) walk(dir, 0)
  return parts.join("\n")
}

/** Marks a page this file wrote, so a later build may replace it and an authored one is never touched. */
export const LEGAL_MARK = '<meta name="pugi:legal" content="template, review by the owner" />'

/**
 * Write `/privacy/index.html` and `/cookies/index.html` into a finished build.
 * A page the site already has (its own `public/privacy/index.html`, or a
 * multi-page build's own policy) is the owner's and is left as it is.
 * Returns which pages were written.
 */
export function writeLegalPages(outDir: string, facts: LegalFacts): LegalServices & { written: string[] } {
  const services = detectServices(builtCode(outDir), facts.ga4)
  const pages: Array<[string, Doc]> = [
    ["privacy", privacyDoc(facts, services)],
    ["cookies", cookiesDoc(facts, services)],
  ]
  const written: string[] = []
  for (const [slug, doc] of pages) {
    const target = path.join(outDir, slug, "index.html")
    const own = [target, path.join(outDir, `${slug}.html`)].find((f) => existsSync(f))
    if (own && !readFileSync(own, "utf8").includes(LEGAL_MARK)) continue
    mkdirSync(path.join(outDir, slug), { recursive: true })
    const canonical = facts.siteUrl ? `${facts.siteUrl}/${slug}/` : undefined
    writeFileSync(
      path.join(outDir, slug, "index.html"),
      legalPage(facts, doc, { ...(canonical ? { canonical } : {}), consentScript: services.analytics, settingsButton: services.analytics && slug === "cookies" }),
    )
    written.push(slug)
  }
  return { ...services, written }
}

/** The consent `<script>` tag for the site's own pages, or "" without analytics. */
export function consentTag(ga4: string | undefined): string {
  return ga4 ? `<script src="/pugi-consent.js" defer></script>` : ""
}
