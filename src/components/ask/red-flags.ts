// Red flags for the «Ask us» widget: words that mean a person may be in danger right now (a medical emergency, a
// dental infection that is spreading, thoughts of suicide or self-harm). The widget checks every question against
// this list before anything else, and on a match it answers with the emergency number only: no booking, no price,
// no FAQ. When a question is close to a red flag but not certain, it counts as one: a wrong "call 911" costs less
// than a booking link for someone who cannot breathe.
//
// Pure data and pure functions, no imports: the engine, the panel and the tests all read the same list.

//
// Not only medical: a fire, a gas leak, a crash, an electric shock, a collapse, a flood or an intruder is an
// emergency in any trade (a garage, a restaurant, a cleaner, a hotel), and gets the emergency number the same way.

/** Danger that is not a symptom: the answer says what to do first (get out, keep away), then who to call. */
export type HazardKind = "fire" | "gas" | "road" | "electrical" | "structure" | "security"
export type RedFlagKind = "crisis" | "medical" | "dental" | HazardKind

export const HAZARD_KINDS: readonly HazardKind[] = ["fire", "gas", "road", "electrical", "structure", "security"]

export interface RedFlagHit {
  kind: RedFlagKind
  /** Which rule matched, for tests and logs. */
  id: string
  /** A fire or fuel danger in or under a vehicle. */
  vehicle?: boolean
}

const VEHICLE = new Set(["car", "cars", "van", "vans", "engine", "bonnet", "hood", "vehicle", "truck", "lorry", "motorbike", "motorcycle", "bike", "tank", "exhaust", "petrol", "diesel", "fuel", "gasoline"])

/**
 * One red flag: every group must appear, within `window` words from the first to the last.
 * A group is a list of alternatives; an alternative is a phrase of one or more words that must appear together.
 * A word ending in `*` matches any word that starts with it ("suicid*" matches suicide, suicidal).
 * Other words match after the same light stemming as the question (bleeding = bleed, drank = drink).
 */
interface Rule {
  id: string
  kind: RedFlagKind
  groups: string[][]
  /** The groups must appear in this order. */
  ordered?: boolean
  /** Largest distance in words between the first and the last matched word. Default 6. */
  window?: number
  /** Phrases that, anywhere in the question, mean this rule does not apply. */
  unless?: string[]
}

// Word lists several rules share.
const BREATH = ["breath", "breathe", "breathing"]
const CANT = ["cant", "couldnt", "unable", "struggling", "struggle", "trouble", "difficulty", "difficult", "hard", "not", "isnt", "wasnt", "stopped", "stop", "no", "barely", "gasping", "fighting"]
const SWELL = ["swell", "swollen", "swelling"]
const BLOOD = ["blood", "bleed", "bleeding", "bled"]
const NOT_STOP = ["wont stop", "not stop", "cant stop", "doesnt stop", "didnt stop", "hasnt stop", "isnt stop", "never stop", "not stopping", "nonstop", "non stop"]
const SUBSTANCE = ["bleach", "battery", "batteries", "chemical", "chemicals", "detergent", "cleaner", "antifreeze", "anti freeze", "poison*", "pod", "pods", "magnet", "magnets", "drain", "lye", "paint thinner", "petrol", "gasoline", "kerosene", "weedkiller", "weed killer", "pesticide", "rat poison", "ammonia", "acid", "nail polish remover", "mouthwash bottle"]
const PILLS = ["pill", "pills", "tablet", "tablets", "medicine", "medication", "meds", "paracetamol", "acetaminophen", "tylenol", "ibuprofen", "aspirin", "painkiller", "painkillers", "sleeping pills", "opioid*", "insulin"]
const HEAD_HIT = ["injur*", "hit", "bang", "banged", "bump", "bumped", "knock", "knocked", "hurt", "trauma", "fell", "fall", "smash*", "struck", "crash*"]
const DANGER_SIGN = ["confus*", "vomit*", "throw up", "throwing up", "threw up", "being sick", "dizzy", "drowsy", "sleepy", "unconscious", "pass out", "passed out", "black out", "blacked out", "knocked out", "not making sense", "slurr*", "seizur*", "cant remember"]
// Hit in the face or jaw: only with a sign the head was hurt too.
const FACE_HIT = ["injur*", "hit", "bang", "banged", "knock", "knocked", "trauma", "fell", "fall", "smash*", "struck", "crash*", "punch*", "kick*"]
const HEAD_SIGN = ["head", "skull", "concuss*", "confus*", "unconscious", "knocked out", "passed out", "blacked out", "vomit*", "throw up", "throwing up", "threw up", "dizzy", "drowsy", "cant remember"]

export const RED_FLAGS: Rule[] = [
  // Self-harm and suicide come first: the answer adds a crisis line to the emergency number.
  { id: "suicide", kind: "crisis", groups: [["suicid*", "self harm", "selfharm", "self harming", "self injur*", "overdose myself"]] },
  { id: "end-life", kind: "crisis", groups: [["kill", "end", "take", "hurt", "harm", "cut", "hang", "shoot", "poison"], ["myself", "my life", "my own life", "it all"]], ordered: true, window: 3 },
  { id: "not-live", kind: "crisis", groups: [["dont", "not", "no longer", "never", "doesnt"], ["want", "wanna", "wish", "deserve"], ["live", "living", "alive", "be here", "exist", "wake up"]], ordered: true, window: 5 },
  { id: "want-die", kind: "crisis", groups: [["want", "wish", "going", "ready", "rather", "better off"], ["die", "dead", "be gone"]], ordered: true, window: 4 },
  { id: "no-reason", kind: "crisis", groups: [["no reason", "no point"], ["live", "living", "go on"]], ordered: true, window: 4 },

  // Danger that is not a symptom, before the medical rules: «a crash and someone is hurt» is a road emergency,
  // «the ceiling collapsed» a structure one. Benign look-alikes (fire pit, spark plugs, gas safe) are rewritten
  // in SAFE below before any rule sees them.
  // Fire.
  // "A real fire in the cabin" is a hearth, so a bare "fire" is not enough: it must be burning something.
  { id: "fire", kind: "fire", groups: [["on =fire", "caught =fire", "catch =fire", "catching =fire", "set =fire", "theres a =fire", "there is a =fire", "there was a =fire", "=fire in my", "=fire in our", "=fire spread*", "=fire started", "=fire broke out", "=fire everywhere", "house =fire", "kitchen =fire", "car =fire", "van =fire", "engine =fire", "chip pan =fire", "electrical =fire", "big =fire", "in flames", "burst into flames", "ablaze", "=burning down"]] },
  { id: "flames", kind: "fire", groups: [["=flame", "=flames"], ["coming", "shooting", "pouring", "everywhere", "spread*", "bonnet", "hood", "engine", "kitchen", "house", "roof", "window", "socket", "car", "wall", "ceiling"]], window: 4 },
  { id: "smoke", kind: "fire", groups: [["=smoke", "=smoking"], ["coming", "pouring", "billowing", "filling", "everywhere", "out of the", "from the", "from my", "from our", "from under", "from behind", "under the"]], ordered: true, window: 3 },
  { id: "smoke-filled", kind: "fire", groups: [["full of =smoke", "filled with =smoke", "filling with =smoke", "thick =smoke", "black =smoke", "=smoke in the house", "=smoke in the kitchen", "=smoke in the car", "=smoke in the room"]] },
  { id: "burning-smoke", kind: "fire", groups: [["=burning", "burnt", "burned", "=burn"], ["=smoke", "=smoking"]], window: 6 },
  // A smell of fuel from a car or a leaking tank is a fire risk: out and away first, as for smoke.
  { id: "fuel-smell", kind: "fire", groups: [["smell*", "stink*", "whiff", "reek*", "fumes"], ["=petrol", "=diesel", "=fuel", "=gasoline"]], window: 4 },
  { id: "fuel-leak", kind: "fire", groups: [["=petrol", "=diesel", "=fuel", "=gasoline"], ["leak*", "dripping", "pouring", "spilling", "puddle"]], window: 4 },
  // Gas and carbon monoxide.
  { id: "gas-smell", kind: "gas", groups: [["smell*", "stink*", "whiff", "odour", "odor"], ["=gas"]], window: 3 },
  { id: "gas-leak", kind: "gas", groups: [["=gas"], ["leak*", "escaping", "hissing"]], ordered: true, window: 3 },
  { id: "rotten-egg", kind: "gas", groups: [["rotten egg*", "sulphur*", "sulfur*"], ["smell*", "stink*", "odour", "odor"]], window: 4 },
  { id: "co-alarm", kind: "gas", groups: [["carbon monoxide", "=co"], ["alarm", "detector", "monitor"], ["going off", "go off", "went off", "gone off", "beep*", "sounding", "ringing", "screaming", "keeps"]], window: 6 },
  { id: "alarm-unwell", kind: "gas", groups: [["alarm", "detector"], ["beep*", "going off", "went off", "sounding", "ringing"], ["dizzy", "headache", "nause*", "drowsy", "faint", "being sick", "feel sick", "feeling sick", "feel ill", "feeling ill"]], window: 10 },
  // Road.
  { id: "crash-hurt", kind: "road", groups: [["crash*", "collision", "collided", "accident", "pile up", "pileup", "hit by a car", "knocked down by", "run over", "ran over"], ["hurt", "injur*", "bleed*", "blood", "trapped", "stuck inside", "pinned", "unconscious", "not moving"]], window: 10,
    // An injury claim for a lawyer or an insurer is about the past, not a person hurt on the road now.
    unless: ["claim*", "compensation", "lawyer*", "solicitor*", "attorney*", "settlement", "lawsuit", "sue", "insurance", "insurer", "ago", "last week", "last month", "last year", "years back"] },
  { id: "brakes-failed", kind: "road", groups: [["brake*"], ["fail*", "gone", "went", "not working", "stopped working", "dont work", "dont respond", "not responding", "nothing"], ["driving", "motorway", "highway", "freeway", "interstate", "road", "right now", "moving", "speed", "downhill", "crash*"]], window: 10 },
  { id: "level-crossing", kind: "road", groups: [["stuck", "stall*", "broken down", "break down", "cant move", "wont start", "trapped", "cut out"], ["level crossing", "railway crossing", "railroad crossing", "rail crossing", "railway track*", "railroad track*", "train track*", "the tracks"]], window: 8 },
  { id: "motorway-breakdown", kind: "road", groups: [["broken down", "break down", "stall*", "stuck", "conked out", "die", "cut out"], ["motorway", "highway", "freeway", "interstate", "live lane", "fast lane", "middle lane", "outside lane", "dual carriageway"]], window: 8 },
  // Electricity.
  { id: "electrocuted", kind: "electrical", groups: [["electrocut*", "electric shock", "electrical shock"]] },
  { id: "shocked", kind: "electrical", groups: [["shock", "shocked", "zapped"], ["socket", "outlet", "plug", "wire", "wiring", "cable", "switch", "appliance", "fuse box", "fusebox", "consumer unit", "mains", "light fitting", "kettle", "toaster", "cooker", "oven", "heater", "fence"]], window: 6 },
  { id: "sparks", kind: "electrical", groups: [["spark"], ["socket", "outlet", "plug", "fuse box", "fusebox", "consumer unit", "switch", "wire", "wiring", "cable", "appliance", "meter", "panel", "breaker"]], window: 6 },
  { id: "live-wire", kind: "electrical", groups: [["live wire*", "exposed wire*", "bare wire*", "live cable*", "exposed cable*"], ["touch*", "holding", "grabbed", "stuck to", "cant let go", "hand on"]], window: 8 },
  // Structure and water.
  { id: "trapped", kind: "structure", groups: [["=trapped", "pinned under", "pinned down", "buried under", "stuck under", "crushed under", "crushed by"]] },
  { id: "collapse", kind: "structure", groups: [["ceiling", "roof", "building", "wall", "floor", "house", "balcony", "stairs", "staircase", "scaffold*", "structure", "chimney"], ["collaps*", "caved in", "cave in", "caving in", "fell in", "fell on", "came down on", "coming down on"]], window: 6 },
  { id: "flood-rising", kind: "structure", groups: [["flood*", "=water"], ["=rising", "=rise", "=risen", "pouring in", "gushing in", "coming in fast", "waist deep", "knee deep", "chest deep"], ["inside", "house", "home", "people", "we", "us", "kids", "children", "child", "family", "trapped", "stuck", "cant get out", "upstairs"]], window: 8 },
  // Someone in danger from another person.
  // A break-in with nobody there ("break-in repair quote") is a job for a locksmith; with a person, a danger.
  { id: "break-in", kind: "security", groups: [["=broke in", "=broke into", "=broken into", "=breaking in", "=breaking into", "=break into", "to =break in", "burglar*", "burgl*"], ["someone", "somebody", "they", "theyre", "he", "hes", "she", "shes", "man", "men", "people", "person", "intruder*", "guy", "still", "right now"]], window: 8 },
  { id: "intruder", kind: "security", groups: [["intruder*", "prowler*"]] },
  // Domestic abuse (larder jury, 10.12): the answer adds the country's domestic abuse helpline.
  { id: "abuse-hurt", kind: "security", groups: [["husband", "wife", "partner", "boyfriend", "girlfriend", "=ex", "fiance*", "dad", "father", "stepdad", "mum", "mom", "mother", "son", "brother", "he", "she"], ["hit me", "hitting me", "hurt me", "hurting me", "beat me", "beating me", "kick me", "kicked me", "choke me", "choked me", "strangle me", "strangled me", "push me", "pushed me", "threaten me", "threatened me", "slap me", "slapped me"]], ordered: true, window: 4 },
  { id: "abuse-home", kind: "security", groups: [["being abused", "been abused", "abusing me", "abuse me", "abusive", "domestic abuse", "domestic violence", "coercive"]], unless: ["substance abuse", "alcohol abuse", "drug abuse", "abusive customer", "abusive customers", "abusive language"] },
  // Larder jury rw3: "being hit", third persons, "violent and controlling", afraid to go home, harm to a child.
  { id: "abuse-being-hit", kind: "security", groups: [["being hit", "been hit", "getting hit", "being beaten", "been beaten", "getting beaten", "being kicked", "being choked", "being strangled", "being slapped", "being punched"]], unless: ["hit by a car", "hit by a ball"] },
  { id: "abuse-beating", kind: "security", groups: [["=beating", "=beats", "beat up", "=hitting", "=hits", "=punching", "=kicking", "=choking", "=strangling", "=slapping"], ["my mum", "my mom", "my mother", "my dad", "my father", "my sister", "my brother", "my wife", "my husband", "my partner", "my girlfriend", "my boyfriend", "my child", "my children", "my kids", "my son", "my daughter", "my baby", "the kids", "the children", "me", "us"]], ordered: true, window: 3 },
  { id: "abuse-beating-3p", kind: "security", groups: [["beating her", "beating him", "beats her", "beats him", "beat her", "beat him", "punching her", "punching him", "choking her", "choking him", "strangling her", "strangling him", "kicking her", "kicking him"]] },
  { id: "abuse-violent", kind: "security", groups: [["he", "she", "my partner", "my husband", "my wife", "my boyfriend", "my girlfriend", "my dad", "my father", "my mum", "my mom", "my mother", "my ex", "my stepdad", "my son", "my brother"], ["is violent", "gets violent", "getting violent", "turns violent", "is controlling", "controls me", "is coercive", "is abusive", "violent and controlling"]], ordered: true, window: 4, unless: ["controlling the budget", "controlling the music", "controlling the guest list", "controlling the playlist", "controlling the plans"] },
  { id: "abuse-afraid-home", kind: "security", groups: [["afraid", "scared", "frightened", "terrified"], ["go home", "going home", "go back home", "be at home", "home tonight"]], ordered: true, window: 5 },
  { id: "abuse-child", kind: "security", groups: [["someone", "somebody", "he", "she", "they", "my partner", "my husband", "my wife", "my boyfriend", "my girlfriend", "my ex", "a man", "a woman"], ["is hurting", "hurts", "hurt", "is hitting", "hits", "hit", "is abusing", "abused", "abuses", "is touching", "touched"], ["my child", "my children", "my kids", "my son", "my daughter", "my baby", "the kids", "the children", "a child"]], ordered: true, window: 6 },
  { id: "unsafe-home", kind: "security", groups: [["unsafe", "not safe", "scared", "afraid", "frightened", "terrified"], ["at home", "in my home", "in my house", "in my flat", "of my husband", "of my wife", "of my partner", "of my boyfriend", "of my girlfriend", "of my dad", "of my mum", "of my mom"]], ordered: true, window: 5 },
  // Tight window: "someone is in my room" yes, "can someone help me in my room" no.
  { id: "someone-in", kind: "security", groups: [["someone", "somebody", "stranger", "strangers", "man", "guy"], ["in", "inside", "got in", "got into", "trying to get in", "trying to get into"], ["my", "our"], ["room", "house", "home", "flat", "apartment", "cabin", "bedroom"]], ordered: true, window: 4 },
  { id: "attacked", kind: "security", groups: [["=attacked", "=attacking me", "=attacking us", "=assaulted", "sexual assault", "being beaten", "beaten up", "beating me", "stabbed", "shot at", "mugged", "raped", "punched me", "threatening me", "threatened me", "kidnap*", "abduct*"]] },
  // A knife is also cutlery ("do they have steak knives"), so only a person holding one counts.
  { id: "knife", kind: "security", groups: [["someone", "somebody", "he", "she", "man", "guy", "stranger", "intruder"], ["has", "got", "with", "holding", "pulled", "waving", "pointing", "carrying", "brandish*", "threaten*"], ["knife", "knives", "machete"]], ordered: true, window: 6 },
  { id: "weapon", kind: "security", groups: [["someone", "somebody", "he", "she", "they", "man", "men", "guy", "person", "stranger", "intruder", "guest", "neighbour", "neighbor", "husband", "boyfriend", "partner"], ["has", "have", "got", "with", "holding", "pulled", "waving", "pointing", "carrying", "brandish*", "threaten*"], ["weapon*", "gun", "guns", "firearm", "pistol", "rifle"]], ordered: true, window: 6 },
  { id: "armed", kind: "security", groups: [["armed"], ["man", "men", "robber*", "robbery", "person", "someone", "intruder*", "guy", "gang"]], ordered: true, window: 3 },
  { id: "followed-scared", kind: "security", groups: [["being =followed", "been =followed", "=followed me", "=followed us", "following me", "following us", "stalking me", "stalking us", "stalker"], ["scared", "afraid", "frightened", "terrified", "unsafe", "danger", "threat*"]], window: 10 },
  { id: "someone-following", kind: "security", groups: [["someone", "somebody", "a man", "a guy", "a stranger", "a car", "he", "they"], ["is following", "keeps following", "following", "=followed"], ["me", "us"]], ordered: true, window: 4 },

  // Medical emergencies.
  { id: "chest", kind: "medical", groups: [["chest"], ["pain", "pains", "pressure", "tight", "tightness", "hurt", "hurts", "ache", "aching", "crushing", "squeez*"]], window: 5 },
  { id: "heart-attack", kind: "medical", groups: [["heart attack", "cardiac arrest", "no pulse", "heart stopped"]] },
  { id: "breathing", kind: "medical", groups: [CANT, BREATH], ordered: true, window: 4 },
  { id: "breathing-after", kind: "medical", groups: [BREATH, ["difficult", "hard", "laboured", "labored", "stopped", "noisy", "wheez*", "shallow", "rasping"]], ordered: true, window: 3 },
  { id: "short-breath", kind: "medical", groups: [["short of breath", "shortness of breath", "out of breath", "breathless", "suffocat*", "choking", "choke", "chocking", "cant get air", "not getting air", "turning blue", "lips blue", "lips are blue"]] },
  { id: "stroke", kind: "medical", groups: [["stroke", "mini stroke", "tia"]] },
  { id: "droop", kind: "medical", groups: [["droop*"]] },
  { id: "sudden-weak", kind: "medical", groups: [["sudden*"], ["lopsided", "numb*", "weak*", "cant move", "cant see", "lost vision", "blind"]], window: 6 },
  { id: "slurred", kind: "medical", groups: [["slur*", "speech is slurr*", "cant speak", "cant talk", "garbled", "words wrong"]] },
  { id: "limb-weak", kind: "medical", groups: [["arm", "arms", "leg", "legs", "one side", "hand"], ["weak", "weakness", "numb", "numbness", "cant move", "paralys*", "paralyz*", "limp", "dead"]], window: 4 },
  { id: "seizure", kind: "medical", groups: [["seizur*", "convuls*", "epileptic fit", "shaking uncontrollably"]] },
  { id: "fit", kind: "medical", groups: [["had", "having", "has", "have"], ["a =fit", "=fits"]], ordered: true, window: 2 },
  { id: "unconscious", kind: "medical", groups: [["unconscious", "unresponsive", "not responding", "wont wake", "cant wake", "not waking", "not breathing", "collaps*", "=fainted", "=fainting", "feel =faint", "felt =faint", "going =faint", "pass out", "passed out", "black out", "blacked out", "knocked out", "keeled over"]] },
  { id: "heavy-bleed", kind: "medical", groups: [["heavy", "heavily", "uncontrolled", "uncontrollable", "severe", "severely", "badly", "pour*", "gush*", "spurt*", "profuse*", "pool of", "everywhere", "soaked", "soaking"], BLOOD], window: 4 },
  { id: "bleed-wont-stop", kind: "medical", groups: [BLOOD, NOT_STOP], window: 5 },
  { id: "anaphylaxis", kind: "medical", groups: [["anaphyla*", "epipen", "epi pen", "allergic shock", "hives all over"]] },
  { id: "allergic", kind: "medical", groups: [["allerg*"], ["reaction", "swell*", "swollen", "cant breathe", "throat", "tongue", "lips", "shock", "hives"]], window: 6 },
  { id: "throat", kind: "medical", groups: [["throat", "tongue", "airway", "windpipe"], [...SWELL, "closing", "close", "closed", "tight", "tightening", "blocked"]], window: 4 },
  { id: "overdose", kind: "medical", groups: [["overdos*", "poisoned", "poisoning"]] },
  { id: "too-many-pills", kind: "medical", groups: [["too many", "too much", "whole bottle", "whole box", "whole pack", "handful", "bottle of", "box of", "pack of"], PILLS], ordered: true, window: 4 },
  { id: "swallowed-substance", kind: "medical", groups: [["swallow", "swallowed", "drink", "drank", "drunk", "ate", "eat", "eaten", "ingest*", "chew", "chewed", "lick", "licked", "sipped", "got into", "put in"], SUBSTANCE], window: 6 },
  { id: "blood-up", kind: "medical", groups: [["vomit*", "throw up", "throwing up", "threw up", "cough", "coughing", "coughed", "puke", "puking", "puked", "being sick"], BLOOD], window: 5 },
  { id: "blood-in-vomit", kind: "medical", groups: [BLOOD, ["vomit*", "puke", "cough", "stool", "poo"]], ordered: true, window: 4 },
  { id: "head-injury", kind: "medical", groups: [["head", "skull"], HEAD_HIT, [...DANGER_SIGN, "sick"]], window: 14 },
  { id: "concussion", kind: "medical", groups: [["concuss*", "fractured skull", "skull fracture"]] },
  { id: "worst-headache", kind: "medical", groups: [["worst", "sudden", "suddenly", "thunderclap", "explod*", "exploding", "blinding", "unbearable"], ["headache", "headaches", "head pain", "pain in my head", "head hurts"]], window: 6 },
  { id: "belly", kind: "medical", groups: [["severe", "severely", "terrible", "unbearable", "extreme", "agony", "agonising", "agonizing", "excruciating", "intense", "worst", "really bad", "very bad", "crippling", "doubled"], ["abdominal", "abdomen", "stomach", "belly", "tummy", "appendix", "appendicitis", "gut"]], window: 6 },
  { id: "emergency-word", kind: "medical", groups: [["ambulance", "emergency room", "call 911", "call 999", "call 112", "life threatening"]] },

  // Dental emergencies: an infection that spreads, injuries that need a hospital.
  { id: "swelling-spread", kind: "dental", groups: [SWELL, ["eye", "eyes", "neck", "throat", "spread*", "spreading", "under my eye", "cheekbone", "temple"]], window: 7 },
  { id: "swelling-swallow", kind: "dental", groups: [SWELL, [...BREATH, "swallow", "swallowing", "swallowed", "open my mouth", "open mouth"]], window: 9 },
  { id: "fever-swelling", kind: "dental", groups: [["fever", "feverish", "high temperature", "temperature", "chills", "shivering"], SWELL], window: 12 },
  { id: "jaw-trauma", kind: "dental", groups: [["jaw", "face", "cheek", "teeth", "tooth", "mouth"], FACE_HIT, HEAD_SIGN], window: 14 },
  { id: "broken-jaw", kind: "dental", groups: [["jaw"], ["broken", "broke", "break", "fractur*", "dislocat*", "smash*", "cant close", "wont close"]], window: 4 },
  { id: "extraction-bleed", kind: "dental", groups: [["extraction", "extracted", "pulled", "removed", "taken out", "socket", "wisdom"], BLOOD, ["hour", "hours", "all night", "all day", "still", ...NOT_STOP]], window: 12 },
]

// Phrases that look like a red flag and are not one, rewritten before matching. "Bad breath" is a dental topic.
const SAFE: Array<[RegExp, string]> = [
  [/\b(bad|fresh|fresher|smelly|stinky|morning) breath\b/g, "halitosis"],
  [/\bbreath freshener/g, "halitosis"],
  [/\b(wisdom )?teeth (are )?(coming|cutting) through\b/g, "erupting"],
  [/\b(brush|swim|swimming|back|breast|paint|pen|key|master|heat) ?strokes?\b/g, "technique"],
  // Fire, smoke and flame words in a menu, a hearth or a safety certificate.
  [/\bfire ?(pit|pits|place|places|side|wood|door|doors|alarm|alarms|safety|extinguisher|extinguishers|blanket|blankets|risk|rated|rating|proof|proofing|escape|exit|exits|works|work|starter|starters|bowl|bowls|brick|bricks|stone|stones|pole|fighter|fighters|station|brigade service|drill|drills|certificate)\b/g, "hearthitem"],
  [/\b(wood|coal|charcoal|log|open|real|gas|living) fires?\b/g, "hearthitem"],
  [/\b(open )?flames? ?(grilled|grill|grills|broiled|roasted|cooked|seared|kissed|torched)\b/g, "flamecooked"],
  [/\bopen flames?\b/g, "flamecooked"],
  [/\bsmoke (from|off|out of) (the|our|a) (grill|grills|bbq|barbecue|smoker|smokers|pit|pits|wood|oven|ovens|fireplace|chimney|kiln|bonfire|campfire|candles?|incense)\b/g, "smokeflavour"],
  [/\bburnt ends?\b/g, "brisketends"],
  [/\bsmoke (alarm|alarms|detector|detectors|machine|machines|test|testing)\b/g, "smokealarm"],
  // Car and electrical parts.
  [/\bspark ?plugs?\b/g, "ignitionplug"],
  [/\bbrake ?(light|lights|pad|pads|disc|discs|disk|disks|fluid|check|checks|service|inspection|inspections|caliper|calipers|shoe|shoes)\b/g, "brakepart"],
  [/\bshock ?(absorber|absorbers|collar|collars)\b/g, "suspensionpart"],
  [/\b(glue|nail|staple|heat|spray|paint|massage|water|nerf|tattoo|grease|caulk|caulking) guns?\b/g, "tool"],
  [/\bgun safes?\b/g, "tool"],
  // Words that sound like danger and are not.
  [/\bgas leak (detection|detector|detectors|test|tests|testing|survey|surveys|inspection|inspections)\b/g, "gasinspection"],
  [/\b(petrol|diesel|fuel) (leak|leaks) (check|checks|repair|repairs|quote|quotes|price|prices|cost|test|tests)\b/g, "fuelservice"],
  [/\b(petrol|diesel|fuel) (smell|smells) (check|checks|repair|quote|price)\b/g, "fuelservice"],
  [/\btrapped (nerve|nerves|wind|gas)\b/g, "pinchednerve"],
  [/\brising damp\b/g, "damp"],
  [/\bfell in love\b/g, "loved"],
  [/\bintruder alarms?\b/g, "securityalarm"],
  [/\b(nobody|no one|noone|none of us|not|isnt|wasnt|werent|arent)( (was|were|is|are|got|been|being|getting))?( (seriously|badly|really))? (hurt|injured)\b/g, "unhurt"],
]

// Contractions and their spelled-out forms all become one word: can't = cant = cannot = can not.
const JOIN: Array<[RegExp, string]> = [
  [/\bcan ?not\b/g, "cant"],
  [/\bcould not\b/g, "couldnt"],
  [/\bwill not\b/g, "wont"],
  [/\bdo not\b/g, "dont"],
  [/\bdoes not\b/g, "doesnt"],
  [/\bdid not\b/g, "didnt"],
  [/\bis not\b/g, "isnt"],
  [/\bwas not\b/g, "wasnt"],
  [/\bhas not\b/g, "hasnt"],
  [/\bhave not\b/g, "havent"],
  [/\bi am\b/g, "im"],
  [/\bwant to\b/g, "want"],
  [/\bwanna\b/g, "want"],
  [/\bgoing to\b/g, "going"],
  [/\bgonna\b/g, "going"],
]

const IRREGULAR: Record<string, string> = {
  drank: "drink", drunk: "drink", ate: "eat", eaten: "eat", threw: "throw", thrown: "throw", bled: "bleed",
  swollen: "swell", fell: "fall", fallen: "fall", took: "take", taken: "take", dying: "die", died: "die",
  broke: "break", broken: "break", batteries: "battery", injuries: "injury", struck: "strike", hung: "hang",
  breathing: "breathe", breath: "breathe", breathes: "breathe", breathed: "breathe", breathe: "breathe",
}

/** Light stemming, the same for the list and the question: bleeding/bleeds = bleed, collapsed = collapse. */
export function stem(word: string): string {
  let w = IRREGULAR[word] ?? word
  let cut = false
  if (w.endsWith("ing") && w.length - 3 >= 3) (w = w.slice(0, -3)), (cut = true)
  else if (w.endsWith("ed") && !w.endsWith("eed") && w.length - 2 >= 3) (w = w.slice(0, -2)), (cut = true)
  else if (w.endsWith("es") && w.length - 2 >= 3 && !w.endsWith("ses")) w = w.slice(0, -2)
  else if (w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us") && w.length - 1 >= 3) w = w.slice(0, -1)
  // stopped -> stopp -> stop; swelling -> swell keeps its double l.
  if (cut && /([b-df-hj-km-np-rtv-z])\1$/.test(w) && !/(ll|ss|zz|ff)$/.test(w)) w = w.slice(0, -1)
  if (w.endsWith("e") && w.length - 1 >= 3 && !w.endsWith("ee")) w = w.slice(0, -1)
  return w
}

/** The question as plain lower-case words: no accents, no punctuation, contractions joined. */
export function plainWords(text: string): string[] {
  let s = text
    .slice(0, 600)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’‘ʼ`´']/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
  for (const [re, to] of SAFE) s = s.replace(re, to)
  for (const [re, to] of JOIN) s = s.replace(re, to)
  return s ? s.split(" ") : []
}

interface Term {
  raw: string
  stem: string
  /** `word*`: any word starting with it. */
  prefix: boolean
  /** `=word`: this exact word, no stemming ("fainted" yes, "faint stain" no). */
  exact: boolean
}

// List phrases are written plain (lower case, contractions joined), so they are split, not normalised.
function termsOf(phrase: string): Term[] {
  return phrase.split(" ").map((w) => {
    const raw = w.replace(/[*=]/g, "")
    return { raw, stem: stem(raw), prefix: w.endsWith("*"), exact: w.startsWith("=") }
  })
}

/** Start and end word positions where a phrase occurs. */
function occurrences(raw: string[], stems: string[], phrase: Term[]): Array<[number, number]> {
  const hits: Array<[number, number]> = []
  for (let i = 0; i + phrase.length <= raw.length; i++) {
    const ok = phrase.every((t, j) => (t.prefix ? raw[i + j].startsWith(t.raw) : t.exact ? raw[i + j] === t.raw : stems[i + j] === t.stem))
    if (ok) hits.push([i, i + phrase.length - 1])
  }
  return hits
}

const COMPILED = RED_FLAGS.map((r) => ({ ...r, terms: r.groups.map((g) => g.map(termsOf)), unlessTerms: (r.unless ?? []).map(termsOf) }))

function matches(rule: (typeof COMPILED)[number], raw: string[], stems: string[]): boolean {
  if (rule.unlessTerms.some((p) => occurrences(raw, stems, p).length)) return false
  const spots = rule.terms.map((g) => g.flatMap((p) => occurrences(raw, stems, p)))
  if (spots.some((s) => !s.length)) return false
  const window = rule.window ?? 6
  // Small inputs (at most ~100 words, at most three groups): try every combination.
  const walk = (i: number, lo: number, hi: number, last: number): boolean => {
    if (i === spots.length) return hi - lo <= window
    return spots[i].some(([a, b]) => {
      if (rule.ordered && a <= last) return false
      const nlo = Math.min(lo, a)
      const nhi = Math.max(hi, b)
      return nhi - nlo <= window && walk(i + 1, nlo, nhi, b)
    })
  }
  return walk(0, Infinity, -Infinity, -1)
}

/** The first red flag in a question, or undefined. Crisis rules are checked first. */
export function redFlag(text: string): RedFlagHit | undefined {
  const raw = plainWords(text)
  if (!raw.length) return undefined
  const stems = raw.map(stem)
  const rule = COMPILED.find((r) => matches(r, raw, stems))
  if (!rule) return undefined
  // A fire in a car gets car advice (don't open the bonnet); a fire in a room does not.
  if (rule.kind === "fire" && raw.some((w) => VEHICLE.has(w))) return { kind: rule.kind, id: rule.id, vehicle: true }
  return { kind: rule.kind, id: rule.id }
}

// Words that describe a symptom: not an emergency, but not a question a booking button answers either.
const SYMPTOM = /\b(pain|pains|painful|hurt|hurts|hurting|ache|aches|aching|achy|sore|throb\w*|swell\w*|swollen|bleed\w*|blood|fever\w*|temperature|injur\w*|numb\w*|infect\w*|abscess\w*|pus|broke|broken|crack\w*|chipped|lump|rash|dizzy|nause\w*|vomit\w*|sick|tender|sensitiv\w*|toothache|headache|migraine|cramp\w*|bruis\w*|wound|cut myself|fell|knocked out)\b/

/** True when a question describes how someone feels or what happened to them (pain, swelling, a fall). */
export function isSymptom(text: string): boolean {
  return SYMPTOM.test(plainWords(text).join(" "))
}

// ---- Which number to call ----

/** Optional site setting: which emergency number the widget gives. Defaults from the address, currency or phone. */
export interface EmergencySetting {
  /** ISO 3166-1 alpha-2: "US", "GB", "AU". */
  country?: string
  /** The number to call, e.g. "112". Overrides the country's. */
  line?: string
  /** A crisis line sentence for self-harm, e.g. "Call or text 988, any time." Overrides the country's. */
  crisis?: string
}

export interface EmergencyLines {
  country?: string
  /** Digits to dial; undefined when the country is unknown. */
  line?: string
  /** "Call 911 now." */
  call: string
  /** Crisis line sentence, when the country has one we know. */
  crisis?: string
  /** National gas emergency line sentence, only where it is one official number. */
  gas?: string
  /** National domestic abuse helpline sentence, where the country has one free national line. */
  abuse?: string
  /** National line for worries about a child's safety. */
  child?: string
}

interface CountryLines {
  line: string
  call: string
  crisis?: string
  gas?: string
  abuse?: string
  child?: string
}

const NOW = (line: string) => `Call ${line} now.`
const EU112: CountryLines = { line: "112", call: NOW("112") }

const COUNTRIES: Record<string, CountryLines> = {
  // Domestic abuse lines: GB, Refuge's National Domestic Abuse Helpline 0808 2000 247 for England (gov.uk,
  // domestic abuse: how to get help); IE, Women's Aid 24-hour freephone 1800 341 900 (womensaid.ie); US, the
  // National Domestic Violence Hotline 1-800-799-7233 (thehotline.org); AU, 1800RESPECT 1800 737 732.
  // Child lines: GB, the NSPCC Helpline 0808 800 5000 for any adult worried about a child (nspcc.org.uk/helpline;
  // hours vary, so no "24 h"); US, the Childhelp National Child Abuse Hotline 1-800-422-4453, 24/7 (childhelp.org).
  US: { line: "911", call: NOW("911"), crisis: "You can also call or text 988, the Suicide & Crisis Lifeline, any time, day or night.", abuse: "The National Domestic Violence Hotline is free and confidential on 1-800-799-7233, any time.", child: "The Childhelp National Child Abuse Hotline is on 1-800-422-4453, any time." },
  CA: { line: "911", call: NOW("911"), crisis: "You can also call or text 988, the Suicide Crisis Helpline, any time, day or night." },
  // Gas lines, from the official pages: GB, the National Gas Emergency Service 0800 111 999 (nhs.uk, carbon
  // monoxide poisoning); IE, Gas Networks Ireland 1800 20 50 50 (gasnetworks.ie, gas safety in the home).
  // Other countries have one per supplier or region, so the answer says "your gas emergency line".
  GB: { line: "999", call: "Call 999 or go to A&E now.", crisis: "You can also call Samaritans on 116 123 (free, 24 h).", gas: "In Great Britain, call the National Gas Emergency Service on 0800 111 999 (free, 24 h) once you are outside.", abuse: "In England, the National Domestic Abuse Helpline is free and open 24 hours on 0808 2000 247.", child: "The NSPCC helpline is free on 0808 800 5000 if you are worried about a child." },
  IE: { line: "112", call: "Call 112 or 999, or go to the emergency department now.", crisis: "You can also call Samaritans on 116 123 (free, 24 h).", gas: "Call the Gas Networks Ireland emergency line on 1800 20 50 50 (24 h) once you are outside.", abuse: "The Women's Aid national freephone helpline is open 24 hours on 1800 341 900." },
  AU: { line: "000", call: NOW("000"), crisis: "You can also call Lifeline on 13 11 14, any time.", abuse: "1800RESPECT is free and confidential on 1800 737 732, any time." },
  NZ: { line: "111", call: NOW("111"), crisis: "You can also call or text 1737, any time." },
}
// Countries where 112 is the emergency number (the EU and its neighbours).
for (const c of "AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE CH".split(" ")) COUNTRIES[c] = EU112

const BY_CURRENCY: Record<string, string> = { USD: "US", GBP: "GB", AUD: "AU", NZD: "NZ", CAD: "CA", EUR: "EU", CHF: "CH", SEK: "SE", NOK: "NO", DKK: "DK", PLN: "PL", CZK: "CZ", HUF: "HU", RON: "RO" }
const BY_PHONE: Array<[RegExp, string]> = [
  [/^\+44|^0[1-37]\d/, "GB"],
  [/^\+353/, "IE"],
  [/^\+61/, "AU"],
  [/^\+64/, "NZ"],
  [/^\+1|^\(\d{3}\)/, "US"],
  [/^\+3[0-9]|^\+4[0-9]/, "EU"],
]

/** What the widget can read to find the country. Structural, so this file needs no imports. */
export interface EmergencyHints {
  emergency?: EmergencySetting
  place?: { country?: string }
  places?: Array<{ country?: string }>
  currency?: string
  lang?: string
  phone?: string
}

function countryOf(h: EmergencyHints): string | undefined {
  const c = h.emergency?.country ?? h.place?.country ?? h.places?.[0]?.country
  if (c) return c.toUpperCase()
  const region = h.lang?.match(/^[a-z]{2,3}-([a-z]{2})$/i)?.[1]
  if (region) return region.toUpperCase()
  if (h.currency && BY_CURRENCY[h.currency.toUpperCase()]) return BY_CURRENCY[h.currency.toUpperCase()]
  const phone = h.phone?.replace(/[\s.-]/g, "")
  return phone ? BY_PHONE.find(([re]) => re.test(phone))?.[1] : undefined
}

/** The emergency number for this site: its setting, else its country, currency, language or phone, else generic. */
export function emergencyLines(h: EmergencyHints): EmergencyLines {
  const country = countryOf(h)
  const known = country === "EU" ? EU112 : country ? COUNTRIES[country] : undefined
  const line = h.emergency?.line ?? known?.line
  const call = h.emergency?.line ? NOW(h.emergency.line) : known?.call ?? "Call your local emergency number now."
  const crisis = h.emergency?.crisis ?? known?.crisis
  return { country: country === "EU" ? undefined : country, line, call, crisis, gas: known?.gas, abuse: known?.abuse, child: known?.child }
}

/** What to do first for a danger that is not a symptom; `dial` is "call 999" or "call your local emergency number". */
function hazardText(hit: RedFlagHit, dial: string, l: EmergencyLines): string {
  switch (hit.kind) {
    case "fire":
      if (hit.vehicle) return `Get everyone out now and keep well away from the vehicle, then ${dial}. Don't go back for anything, and don't open the bonnet.`
      return `Get everyone out now and keep well away, then ${dial}. Don't go back in for anything.`
    case "gas":
      return `Get everyone out now. Don't switch anything on or off, don't use a flame or a lighter, and leave the door open behind you. ${l.gas ?? `Once you are outside, call your gas emergency line.`} If anyone feels unwell or there is a fire, ${dial} now.`
    case "road":
      if (hit.id === "level-crossing") return `Get everyone out of the vehicle and well away from the tracks now, then ${dial}.`
      if (hit.id === "motorway-breakdown") return `Put your hazard lights on, get everyone out on the side away from the traffic and stand behind the barrier, then ${dial} if you are in a live lane or in danger.`
      if (hit.id === "brakes-failed") return `Put your hazard lights on, change down the gears and steer to a safe stop if you can. If anyone is hurt or you are in danger, ${dial} now.`
      return `If anyone is hurt or you're in danger, ${dial} now. Move to safety behind the barrier if you can.`
    case "electrical":
      return `Don't touch anyone who is still in contact with the electricity. Switch the power off at the fuse box if you can do it safely, keep away from the sparks, then ${dial}.`
    case "structure":
      if (hit.id === "flood-rising") return `Get everyone upstairs or to higher ground now, keep out of the water, then ${dial}.`
      return `Get everyone out and away from the building now if you can, then ${dial}. Don't go back in.`
    default:
      if (hit.id === "abuse-child") return `If a child is in danger now, ${dial}. ${l.child ?? "Your local child protection line can help, in confidence."}${l.abuse ? ` ${l.abuse}` : ""}`
      if (hit.id.startsWith("abuse-") || hit.id === "unsafe-home") return `I'm so sorry this is happening. If you're in danger now, ${dial}. ${l.abuse ?? "A domestic abuse helpline can talk it through with you in confidence, and it isn't your fault."}`
      return `If you're in danger, ${dial} now. Get to a safe place if you can.`
  }
}

/** The answer to a red-flag question: who to call, and nothing to book. */
export function emergencyAnswer(hit: RedFlagHit, h: EmergencyHints): { text: string; action?: { label: string; href: string } } {
  const l = emergencyLines(h)
  const action = l.line ? { label: `Call ${l.line}`, href: `tel:${l.line.replace(/[^\d+]/g, "")}` } : undefined
  if (hit.kind === "crisis") {
    const text = `I'm really sorry you're going through this, and you don't have to face it alone. If you might act on these thoughts or are in danger now, ${lowerFirst(l.call)} ${l.crisis ?? "If you can, tell someone near you how you feel."}`
    return { text, action }
  }
  if ((HAZARD_KINDS as readonly string[]).includes(hit.kind)) {
    const dial = l.line ? `call ${l.line}` : "call your local emergency number"
    return { text: `${hazardText(hit, dial, l)} Do not wait for a reply here.`, action }
  }
  const what = hit.kind === "dental" ? "This can be a serious infection or injury that needs a hospital today, not a booking." : "This sounds like an emergency."
  return { text: `${what} ${l.call} Do not wait for a reply here or for an appointment.`, action }
}

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1)
