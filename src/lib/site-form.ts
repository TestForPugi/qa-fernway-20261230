/// <reference types="vite/client" />
/**
 * Contact and booking forms that reach the owner. Keep this file as it is.
 *
 * On the published site a message is sent to Pugi, which stores it for the
 * owner, shows it in their console and emails it to their account email. The
 * owner is found from the site's own address, so nothing here names them and
 * no email address is published in the page.
 *
 * In Pugi's preview the same request goes to Pugi marked as a test: it is
 * stored for the owner as a test request, so the owner (and Pugi's own check)
 * can see the form really arrives. When Pugi cannot take it (a local dev
 * server, a preview Pugi does not know), the visitor is told that the form
 * works on the published site (never a pretend "sent").
 *
 * Spam: a hidden field a person never fills, the time from the form appearing
 * to submit, and limits on the server.
 *
 * DEMO MODE (Pugi's public catalogue and the logo preview): the form posts
 * nowhere. `submitSiteForm` answers "sent" locally, so the visitor sees the
 * thank-you, and the page makes no request to Pugi or anyone else. Off by
 * default: this project's own build always sends. Only the demo host turns it
 * on, at runtime, and only ever on: the `__PUGI_DEMO__` window flag set to
 * true by a script it adds to the demo page, `demo: true` in the
 * `__PUGI_BRAND__` override, or a parent-frame message `{ type: "pugi:demo" }`
 * / `{ type: "pugi:brand", brand: { demo: true } }` (only from the parent
 * frame on a Pugi origin, see brand-origin.ts). A `demo` boolean written
 * in src/site.config.ts is honoured too (`demo: false` = receive submissions).
 */
import { emergencyLines, type EmergencyHints } from "../components/ask/red-flags"
import { isTrustedBrandMessage } from "./brand-origin"
import { fieldsRedFlag, type NotesAbout } from "./red-flag-text"
import { siteHints } from "./site-hints"

/** Where published sites send messages. A site hosted elsewhere can point it at its own endpoint. */
export const SITE_FORM_ENDPOINT: string =
  (import.meta.env.VITE_PUGI_FORMS_URL as string | undefined) || "https://api.pugi.io/api/site-forms/v1/submit"

declare global {
  interface Window {
    __PUGI_DEMO__?: unknown
  }
}

// The site's own config, if it has one (no error when the file is missing or names its export differently).
const CONFIGS = import.meta.glob("/src/site.config.ts", { eager: true }) as Record<string, Record<string, unknown>>

/** `demo` from src/site.config.ts: the first exported object that sets it as a boolean; undefined when none does. */
export function configDemo(mods: Record<string, Record<string, unknown>> = CONFIGS): boolean | undefined {
  for (const mod of Object.values(mods)) {
    for (const v of [mod.default, ...Object.values(mod)]) {
      const d = v && typeof v === "object" ? (v as { demo?: unknown }).demo : undefined
      if (typeof d === "boolean") return d
    }
  }
  return undefined
}

/**
 * Whose notes this site's forms carry, from src/site.config.ts: an exported `formNotesAbout = "animals"` (a groomer,
 * a kennel) reads them as notes about a pet, where a seizure history is no emergency call; else people.
 */
export function configNotesAbout(mods: Record<string, Record<string, unknown>> = CONFIGS): NotesAbout {
  return Object.values(mods).some((mod) => mod.formNotesAbout === "animals") ? "animals" : "people"
}

let forcedDemo = false

if (typeof window !== "undefined" && window.parent !== window) {
  window.addEventListener("message", (e: MessageEvent) => {
    if (!isTrustedBrandMessage(e)) return
    const d = e.data as { type?: string; brand?: { demo?: unknown } } | null
    if (d?.type === "pugi:demo" || (d?.type === "pugi:brand" && d.brand?.demo === true)) forcedDemo = true
  })
}

/** True when forms must not send (the public demo): forced on by the demo host, else site.config `demo`, else false. */
export function isDemo(): boolean {
  if (forcedDemo) return true
  if (typeof window !== "undefined") {
    if (window.__PUGI_DEMO__ === true) return true
    const b = (window as unknown as { __PUGI_BRAND__?: { demo?: unknown } }).__PUGI_BRAND__
    if (b && typeof b === "object" && b.demo === true) return true
  }
  return configDemo() ?? false
}

/** The hidden field bots fill and people never see. */
export const HONEYPOT_NAME = "company_website"

/** True on the build Pugi publishes; false in the preview and the dev server. */
export function isPublishedSite(): boolean {
  return import.meta.env.VITE_PUGI_PUBLISHED === "1"
}

/**
 * Where a message goes: `live` on the published site, `test` in the preview
 * (Pugi stores it for the owner as a test request).
 */
export type SiteFormMode = "live" | "test"

/** `urgent`: the visitor's own words describe an emergency or a crisis (red-flag-field.ts); nothing was sent. */
export type SiteFormResult = "sent" | "preview" | "invalid" | "busy" | "failed" | "urgent"

type Words = { sent: string; preview: string; invalid: string; busy: string; failed: string; sending: string; urgent: string }

// "This sounds like an emergency": {line} is the site's emergency number (lib/red-flag-field.ts), 112 when unknown
// outside English. The full alert, with what to do first and the crisis line, is <RedFlagAlert>.
const URGENT: Record<string, string> = {
  en: "This sounds like an emergency, so this form has not been sent. Call {line} now. Do not wait for a reply here.",
  ru: "Похоже на экстренный случай, поэтому форма не отправлена. Звоните {line} прямо сейчас, не ждите ответа здесь.",
  uk: "Схоже на невідкладний випадок, тому форму не надіслано. Телефонуйте {line} негайно, не чекайте відповіді тут.",
  es: "Parece una emergencia, así que este formulario no se ha enviado. Llama al {line} ahora. No esperes una respuesta aquí.",
  pt: "Parece uma emergência, por isso este formulário não foi enviado. Ligue já para o {line}. Não espere por uma resposta aqui.",
  fr: "Cela ressemble à une urgence : ce formulaire n’a pas été envoyé. Appelez le {line} maintenant. N’attendez pas de réponse ici.",
  de: "Das klingt nach einem Notfall, daher wurde das Formular nicht gesendet. Rufen Sie jetzt {line} an. Warten Sie nicht auf eine Antwort hier.",
  it: "Sembra un’emergenza, quindi il modulo non è stato inviato. Chiama subito il {line}. Non aspettare una risposta qui.",
  pl: "To wygląda na nagły wypadek, więc formularz nie został wysłany. Zadzwoń teraz pod {line}. Nie czekaj na odpowiedź tutaj.",
  ja: "緊急事態のようです。このフォームは送信されていません。今すぐ {line} に電話してください。ここでの返信を待たないでください。",
  ko: "응급 상황으로 보여 이 양식은 전송되지 않았습니다. 지금 바로 {line}에 전화하세요. 여기서 답변을 기다리지 마세요.",
  zh: "这听起来像是紧急情况，因此表单未发送。请立即拨打 {line}。不要在这里等待回复。",
  ar: "يبدو أن هذه حالة طارئة، لذلك لم يُرسَل هذا النموذج. اتصل بالرقم {line} الآن. لا تنتظر ردًا هنا.",
}

/** The base language code of `lang` ("pt-BR" -> "pt"), "en" when empty. */
const baseLang = (lang: string | undefined) => (lang || "en").toLowerCase().split("-")[0] || "en"

/**
 * "This sounds like an emergency, so this form has not been sent. Call 112 now." in `lang` (English when we have
 * no words for it), with the site's emergency number: 112 outside English when the country is unknown.
 */
export function urgentWords(lang: string | undefined, hints: EmergencyHints = siteHints()): string {
  const base = URGENT[baseLang(lang)] ? baseLang(lang) : "en"
  const line = emergencyLines(hints).line ?? (base === "en" ? "your local emergency number" : "112")
  return URGENT[base]!.replace("{line}", line)
}

const WORDS: Record<string, Omit<Words, "urgent">> = {
  en: { sent: "Thank you! Your message has been sent. We will get back to you soon.", preview: "This is the preview: on the published site this message goes straight to the owner.", invalid: "Please fill in the form before sending.", busy: "Too many messages right now. Please try again a little later.", failed: "The message could not be sent. Please try again.", sending: "Sending…" },
  ru: { sent: "Спасибо! Сообщение отправлено. Мы скоро ответим.", preview: "Это предпросмотр: на опубликованном сайте сообщение сразу придёт владельцу.", invalid: "Заполните форму перед отправкой.", busy: "Слишком много сообщений. Попробуйте чуть позже.", failed: "Не удалось отправить сообщение. Попробуйте ещё раз.", sending: "Отправляем…" },
  uk: { sent: "Дякуємо! Повідомлення надіслано. Ми скоро відповімо.", preview: "Це попередній перегляд: на опублікованому сайті повідомлення одразу надійде власнику.", invalid: "Заповніть форму перед надсиланням.", busy: "Забагато повідомлень. Спробуйте трохи пізніше.", failed: "Не вдалося надіслати повідомлення. Спробуйте ще раз.", sending: "Надсилаємо…" },
  es: { sent: "¡Gracias! Tu mensaje se ha enviado. Te responderemos pronto.", preview: "Esto es la vista previa: en el sitio publicado el mensaje llega directamente al propietario.", invalid: "Rellena el formulario antes de enviarlo.", busy: "Demasiados mensajes ahora mismo. Inténtalo un poco más tarde.", failed: "No se pudo enviar el mensaje. Inténtalo de nuevo.", sending: "Enviando…" },
  pt: { sent: "Obrigado! A sua mensagem foi enviada. Responderemos em breve.", preview: "Esta é a pré-visualização: no site publicado a mensagem chega diretamente ao proprietário.", invalid: "Preencha o formulário antes de enviar.", busy: "Demasiadas mensagens neste momento. Tente um pouco mais tarde.", failed: "Não foi possível enviar a mensagem. Tente novamente.", sending: "A enviar…" },
  fr: { sent: "Merci ! Votre message a été envoyé. Nous vous répondrons bientôt.", preview: "Ceci est l’aperçu : sur le site publié, le message arrive directement au propriétaire.", invalid: "Remplissez le formulaire avant de l’envoyer.", busy: "Trop de messages pour le moment. Réessayez un peu plus tard.", failed: "Le message n’a pas pu être envoyé. Réessayez.", sending: "Envoi…" },
  de: { sent: "Danke! Ihre Nachricht wurde gesendet. Wir melden uns bald.", preview: "Dies ist die Vorschau: Auf der veröffentlichten Seite geht die Nachricht direkt an den Inhaber.", invalid: "Bitte füllen Sie das Formular aus.", busy: "Gerade zu viele Nachrichten. Bitte versuchen Sie es etwas später.", failed: "Die Nachricht konnte nicht gesendet werden. Bitte versuchen Sie es erneut.", sending: "Wird gesendet…" },
  it: { sent: "Grazie! Il tuo messaggio è stato inviato. Ti risponderemo presto.", preview: "Questa è l’anteprima: sul sito pubblicato il messaggio arriva direttamente al titolare.", invalid: "Compila il modulo prima di inviarlo.", busy: "Troppi messaggi in questo momento. Riprova tra poco.", failed: "Impossibile inviare il messaggio. Riprova.", sending: "Invio…" },
  pl: { sent: "Dziękujemy! Wiadomość została wysłana. Wkrótce odpowiemy.", preview: "To podgląd: na opublikowanej stronie wiadomość trafi prosto do właściciela.", invalid: "Wypełnij formularz przed wysłaniem.", busy: "Zbyt wiele wiadomości. Spróbuj za chwilę.", failed: "Nie udało się wysłać wiadomości. Spróbuj ponownie.", sending: "Wysyłanie…" },
  ja: { sent: "ありがとうございます。メッセージを送信しました。折り返しご連絡します。", preview: "これはプレビューです。公開後のサイトでは、メッセージはオーナーに直接届きます。", invalid: "送信する前にフォームに入力してください。", busy: "ただいまメッセージが集中しています。しばらくしてからお試しください。", failed: "メッセージを送信できませんでした。もう一度お試しください。", sending: "送信中…" },
  ko: { sent: "감사합니다! 메시지를 보냈습니다. 곧 연락드리겠습니다.", preview: "미리보기입니다. 게시된 사이트에서는 메시지가 바로 소유자에게 전달됩니다.", invalid: "보내기 전에 양식을 작성해 주세요.", busy: "지금은 메시지가 너무 많습니다. 잠시 후 다시 시도해 주세요.", failed: "메시지를 보내지 못했습니다. 다시 시도해 주세요.", sending: "보내는 중…" },
  zh: { sent: "谢谢！您的留言已发送，我们会尽快回复。", preview: "这是预览：在已发布的网站上，留言会直接发给网站主人。", invalid: "请先填写表单再发送。", busy: "当前留言过多，请稍后再试。", failed: "留言发送失败，请重试。", sending: "正在发送…" },
}

/** The visitor-facing words in the page's language (`<html lang>`), English when it has none of these. */
export function formWords(lang: string = typeof document !== "undefined" ? document.documentElement.lang : "en"): Words {
  const base = baseLang(lang)
  return { ...(WORDS[base] ?? WORDS.en!), urgent: urgentWords(base) }
}

/** The text a field is known by: its `data-label`, its `<label>`, else its name. */
function fieldLabel(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): string {
  const own = el.getAttribute("data-label")?.trim()
  if (own) return own
  const byFor = el.id ? el.form?.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null
  const wrapping = el.closest("label")
  const text = (byFor ?? wrapping)?.textContent?.replace(/\s+/g, " ").trim()
  return (text && text.length <= 40 ? text : el.name).slice(0, 40)
}

/** The form's filled fields as `{ label: value }`, in order; the honeypot and buttons left out. */
export function formFields(form: HTMLFormElement): Record<string, string> {
  const out: Record<string, string> = {}
  for (const el of Array.from(form.elements)) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement)) continue
    if (!el.name || el.name === HONEYPOT_NAME || el.disabled) continue
    if (el instanceof HTMLInputElement && ["submit", "button", "reset", "file", "password", "hidden"].includes(el.type)) continue
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio") && !el.checked) continue
    const value = el.value.trim()
    if (!value) continue
    const key = fieldLabel(el)
    out[key] = out[key] ? `${out[key]}, ${value}` : value
  }
  return out
}

/**
 * Send one message. `startedAt` is when the form appeared (Date.now()).
 * Resolves to what the visitor should be told; never throws.
 */
export async function submitSiteForm(input: {
  form: string
  fields: Record<string, string>
  honeypot?: string
  startedAt: number
  page?: string
}): Promise<SiteFormResult> {
  if (Object.keys(input.fields).length === 0) return "invalid"
  // An emergency in the visitor's own words is never sent and never booked, demo or not, whatever the form's own
  // check did: the caller shows the emergency number instead (RedFlagAlert, or formWords().urgent).
  if (fieldsRedFlag(input.fields, configNotesAbout())) return "urgent"
  // The public demo: the thank-you, and no request anywhere.
  if (isDemo()) return new Promise((resolve) => setTimeout(() => resolve("sent"), 350))
  const mode: SiteFormMode = isPublishedSite() ? "live" : "test"
  try {
    const res = await fetch(SITE_FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        form: input.form,
        page: input.page ?? (typeof location !== "undefined" ? location.pathname : "/"),
        fields: input.fields,
        ...(mode === "test" ? { mode } : {}),
        _hp: input.honeypot ?? "",
        _t: Date.now() - input.startedAt,
      }),
    })
    if (res.ok) return "sent"
    if (res.status === 429) return "busy"
    // A preview Pugi could not take the message from (a local dev server, an unknown host): say where it works.
    if (mode === "test") return "preview"
    if (res.status === 400) return "invalid"
    return "failed"
  } catch {
    return mode === "test" ? "preview" : "failed"
  }
}
