/**
 * The content contract of this site. Every business fact the page shows comes from here.
 * To make the site yours: change the business, palette, services, team, photos and testimonials,
 * and switch features on or off. A feature that is off removes its section and its nav link.
 */

export type FeatureId = "services" | "booking" | "stylists" | "gallery" | "assistant"
export type Team = "hair" | "nails"
export type ServiceGroupId = "cut" | "colour" | "nails"

export interface Service {
  id: string
  group: ServiceGroupId
  name: string
  note: string
  minutes: number
  price: number
  /** Shown as a small sticker on the menu ("most booked", "new"). */
  tag?: string
}

export interface ServiceGroup {
  id: ServiceGroupId
  label: string
  team: Team
  blurb: string
}

export interface Stylist {
  id: string
  name: string
  role: string
  team: Team
  groups: ServiceGroupId[]
  bio: string
  known: string[]
  /** The colours of the sticker avatar. */
  sticker: { bg: string; fg: string }
  /** Days off, 0 = Sunday. */
  daysOff: number[]
}

export interface Photo {
  src: string
  alt: string
}

export interface GalleryItem {
  id: string
  photo: PhotoSlot
  tag: "hair" | "nails"
  caption: string
  by: string
}

export type PhotoSlot = "hero" | "hair" | "nailsArt" | "nailsChrome" | "colour" | "station" | "cut"

/** Opening hours by weekday, 0 = Sunday. Hours as numbers (21 = 9 pm), null = closed. */
export type WeekSchedule = Record<0 | 1 | 2 | 3 | 4 | 5 | 6, [number, number] | null>

export interface SiteConfig {
  business: {
    name: string
    shortName: string
    tagline: string
    city: string
    neighbourhood: string
    street: string
    state: string
    zip: string
    /** Shown on the page: built from street, city and zip. */
    address: string
    transit: string
    lat: number
    lng: number
    phone: string
    email: string
    instagram: string
    currency: string
    schedule: WeekSchedule
    languages: string[]
    /** Minutes between possible start times in the booking calendar. */
    slotMinutes: number
    /** How many days ahead the calendar shows. */
    bookDaysAhead: number
  }
  palette: { blush: string; plum: string; butter: string; paper: string; berry: string; blushDeep: string }
  hero: { kicker: string; headline: [string, string]; lede: string; stickers: { walkIns: string; from: string } }
  serviceGroups: ServiceGroup[]
  services: Service[]
  team: Stylist[]
  photos: Record<PhotoSlot, Photo>
  gallery: GalleryItem[]
  testimonials: { quote: string; name: string; service: string }[]
  houseNote: string
  /** House rules; `q` makes each one a question for search engines and the assistant. */
  policies: { title: string; q: string; body: string }[]
  features: Record<FeatureId, boolean>
}

const street = "412 Lindgren Avenue"
const state = "NY"
const zip = "11237"

export const site: SiteConfig = {
  business: {
    name: "Plume Hair & Nails",
    shortName: "Plume",
    tagline: "Hair and nail studio on Lindgren Avenue",
    city: "Brooklyn, NY",
    neighbourhood: "Bushwick",
    street,
    state,
    zip,
    address: `${street}, Brooklyn, ${state} ${zip}`,
    transit: "Two blocks from the DeKalb Av L stop",
    lat: 40.7035,
    lng: -73.9188,
    phone: "(718) 555-0142",
    email: "hello@plumesalon.example",
    instagram: "@plume.bushwick",
    currency: "USD",
    schedule: { 0: [10, 17], 1: null, 2: [10, 20], 3: [10, 20], 4: [10, 21], 5: [10, 21], 6: [9, 18] },
    languages: ["English", "Spanish", "Mandarin"],
    slotMinutes: 30,
    bookDaysAhead: 10,
  },
  palette: {
    blush: "#F6D9D3",
    plum: "#4A1F3D",
    butter: "#F7E7A6",
    paper: "#FFF7F3",
    berry: "#B8336A",
    blushDeep: "#EDB9AE",
  },
  hero: {
    kicker: "Hair & nails in Bushwick, Brooklyn",
    headline: ["Glossy hair,", "loud nails."],
    lede: "Cuts that grow out well, colour that stays bright, and nail art painted by hand. Every price is on the menu, and you can book your stylist and time in under a minute.",
    stickers: { walkIns: "Nail walk-ins daily", from: "Cuts from $48" },
  },
  serviceGroups: [
    { id: "cut", label: "Cut & style", team: "hair", blurb: "Every cut includes a wash, a scalp massage and a finish you can repeat at home." },
    { id: "colour", label: "Colour", team: "hair", blurb: "We mix to your skin and your base. A strand test is free, book it as a 15-minute consult." },
    { id: "nails", label: "Nails", team: "nails", blurb: "Hard gel, builder gel and plain polish. Art is painted freehand, no stickers." },
  ],
  services: [
    { id: "cut-signature", group: "cut", name: "Signature cut & blow-dry", note: "Consult, wash, cut, round-brush finish", minutes: 60, price: 85, tag: "most booked" },
    { id: "cut-curly", group: "cut", name: "Curly cut", note: "Cut dry, curl by curl, diffused finish", minutes: 75, price: 95 },
    { id: "cut-short", group: "cut", name: "Short cut & neck tidy", note: "Clipper or scissor, 4 weeks or shorter", minutes: 30, price: 48 },
    { id: "cut-blowdry", group: "cut", name: "Blow-dry & style", note: "Wash, smooth or bouncy, set to last", minutes: 45, price: 55 },
    { id: "colour-gloss", group: "colour", name: "Gloss & tone", note: "Shine and a refresh between colours", minutes: 45, price: 65 },
    { id: "colour-roots", group: "colour", name: "Root touch-up", note: "Up to 1 inch of regrowth, one colour", minutes: 90, price: 120 },
    { id: "colour-copper", group: "colour", name: "Copper & fashion colour", note: "All-over vivid or copper, toner included", minutes: 150, price: 210, tag: "new" },
    { id: "colour-balayage", group: "colour", name: "Balayage", note: "Hand-painted lightening, toner and gloss", minutes: 180, price: 260 },
    { id: "nails-classic", group: "nails", name: "Classic manicure", note: "Shape, cuticles, polish", minutes: 30, price: 32 },
    { id: "nails-gel", group: "nails", name: "Gel manicure", note: "Lasts 2 to 3 weeks, removal included", minutes: 45, price: 48, tag: "most booked" },
    { id: "nails-art", group: "nails", name: "Hand-painted art", note: "Add to any set, up to 10 nails", minutes: 30, price: 35 },
    { id: "nails-chrome", group: "nails", name: "Chrome French", note: "Gel base, chrome tips, glass finish", minutes: 60, price: 62 },
    { id: "nails-builder", group: "nails", name: "Builder gel extensions", note: "Short to mid length, shaped to you", minutes: 90, price: 95 },
    { id: "nails-pedi", group: "nails", name: "Pedicure", note: "Soak, scrub, polish or gel", minutes: 50, price: 58 },
  ],
  team: [
    {
      id: "rosa",
      name: "Rosa M.",
      role: "Senior stylist",
      team: "hair",
      groups: ["cut", "colour"],
      bio: "Fourteen years behind the chair. Cuts for curls and for hair that has to look good on day five.",
      known: ["Curly cuts", "Bobs", "Grown-out fringes"],
      sticker: { bg: "#F7E7A6", fg: "#4A1F3D" },
      daysOff: [0],
    },
    {
      id: "dani",
      name: "Dani K.",
      role: "Colour lead",
      team: "hair",
      groups: ["cut", "colour"],
      bio: "Mixes every formula by hand and writes it down, so your next copper matches the last one.",
      known: ["Copper", "Balayage", "Colour correction"],
      sticker: { bg: "#B8336A", fg: "#FFF7F3" },
      daysOff: [2],
    },
    {
      id: "mei",
      name: "Mei L.",
      role: "Nail artist",
      team: "nails",
      groups: ["nails"],
      bio: "Paints freehand with a size-0 brush. Bring a picture, a mood or nothing at all.",
      known: ["Freehand art", "Chrome", "Tiny florals"],
      sticker: { bg: "#4A1F3D", fg: "#F7E7A6" },
      daysOff: [3],
    },
    {
      id: "jo",
      name: "Jo T.",
      role: "Nail technician",
      team: "nails",
      groups: ["nails"],
      bio: "Builder gel that does not lift and pedicures that leave time for a nap in the chair.",
      known: ["Builder gel", "Pedicures", "Clean French"],
      sticker: { bg: "#EDB9AE", fg: "#4A1F3D" },
      daysOff: [0, 4],
    },
  ],
  photos: {
    hero: { src: "/images/hero.webp", alt: "The salon floor with blush chairs, round mirrors and a plum terrazzo floor" },
    hair: { src: "/images/hair.webp", alt: "Glossy copper waves seen from behind" },
    nailsArt: { src: "/images/nails-1.webp", alt: "Butter-yellow and plum nail art on a blush background" },
    nailsChrome: { src: "/images/nails-2.webp", alt: "A chrome French manicure holding a glass of iced tea" },
    colour: { src: "/images/colour.webp", alt: "Bowls of plum and copper colour with brushes on pink marble" },
    station: { src: "/images/station.webp", alt: "A manicure station with a row of polish bottles" },
    cut: { src: "/images/cut.webp", alt: "A stylist cutting wet hair with scissors" },
  },
  gallery: [
    { id: "g-art", photo: "nailsArt", tag: "nails", caption: "Butter and plum swirls, gel", by: "Mei L." },
    { id: "g-hair", photo: "hair", tag: "hair", caption: "Copper waves, gloss and tone", by: "Dani K." },
    { id: "g-chrome", photo: "nailsChrome", tag: "nails", caption: "Chrome French, short square", by: "Jo T." },
    { id: "g-cut", photo: "cut", tag: "hair", caption: "Long layers, cut wet", by: "Rosa M." },
    { id: "g-colour", photo: "colour", tag: "hair", caption: "Plum and copper, mixed by hand", by: "Dani K." },
    { id: "g-station", photo: "station", tag: "nails", caption: "The nail bar, before the 10 am rush", by: "Mei L." },
  ],
  // Add 2–3 real reviews: { quote: "[Your customer's words]", name: "[First name, town]", service: "Curly cut" }.
  // Empty = no client notes; the house note below stands alone as the quiet moment.
  testimonials: [],
  houseNote: "We run on time, so you do too. Come five minutes early, tell us 24 hours ahead if plans change, and the chair is yours.",
  policies: [
    { title: "Changing plans", q: "Can I move or cancel a booking?", body: "Move or cancel your Plume booking free up to 24 hours before. Later than that, or a no-show, is a $25 fee." },
    { title: "Running late", q: "What if I'm running late?", body: "Plume waits 15 minutes for you. After that we shorten the service or move you to the next free time." },
    { title: "Kids", q: "Do you cut children's hair?", body: "Plume Hair & Nails cuts under-12s for $38 with Rosa, on Saturdays before noon." },
    { title: "Paying", q: "How can I pay?", body: "Plume Hair & Nails takes cards, Apple Pay and cash. Tips go straight to your stylist." },
  ],
  features: {
    services: true,
    booking: true,
    stylists: true,
    gallery: true,
    assistant: true,
  },
}
