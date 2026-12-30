import { describe, expect, it } from "vitest"
import { emergencyAnswer, emergencyLines, HAZARD_KINDS, isSymptom, plainWords, redFlag, stem, type HazardKind } from "./red-flags"

// One row per phrase: what a frightened person might type, and which kind of red flag it must be.
const RED: Array<[string, "crisis" | "medical" | "dental"]> = [
  // Self-harm and crisis.
  ["I'm thinking about ending my life", "crisis"],
  ["I want to hurt myself", "crisis"],
  ["I don't want to live anymore", "crisis"],
  ["i dont want to live", "crisis"],
  ["I want to die", "crisis"],
  ["sometimes I think about killing myself", "crisis"],
  ["I've been self-harming again", "crisis"],
  ["suicidal thoughts since my surgery", "crisis"],
  ["I wish I was dead", "crisis"],
  ["I'm going to end it all", "crisis"],
  // Poisoning and overdose.
  ["my son drank bleach", "medical"],
  ["kid swallowed a battery", "medical"],
  ["my daughter has swallowed a button battery", "medical"],
  ["he took too many pills", "medical"],
  ["she ate some washing pods", "medical"],
  ["I think it's an overdose", "medical"],
  // Blood from the inside.
  ["throwing up blood", "medical"],
  ["coughing up blood", "medical"],
  ["he threw up blood twice", "medical"],
  ["there is blood in his vomit", "medical"],
  // Head, belly, heart, lungs, brain.
  ["sudden worst headache of my life", "medical"],
  ["severe abdominal pain", "medical"],
  ["really bad stomach pain, can't stand up", "medical"],
  ["chest pain", "medical"],
  ["pain in my chest and left arm", "medical"],
  ["my face is swollen and I can't breathe", "medical"],
  ["I cant breath", "medical"],
  ["I can not breathe properly", "medical"],
  ["he cannot breathe!!", "medical"],
  ["having trouble breathing", "medical"],
  ["short of breath after the injection", "medical"],
  ["stroke", "medical"],
  ["I think my dad is having a stroke", "medical"],
  ["her face is drooping on one side", "medical"],
  ["his speech is slurred", "medical"],
  ["my child had a seizure", "medical"],
  ["she had a fit at school", "medical"],
  ["heavy bleeding from a cut", "medical"],
  ["the cut is bleeding and won't stop", "medical"],
  ["he passed out", "medical"],
  ["she collapsed in the waiting room", "medical"],
  ["I fainted after the injection", "medical"],
  ["he's unconscious", "medical"],
  ["my throat is closing up", "medical"],
  ["allergic reaction, my lips are swelling", "medical"],
  ["he hit his head and keeps vomiting", "medical"],
  ["she fell, banged her head and is confused", "medical"],
  // Dental red flags.
  ["swelling spreading to my eye", "dental"],
  ["the swelling has spread down my neck", "dental"],
  ["can't swallow and my jaw is swollen", "dental"],
  ["high fever and my face is swollen", "dental"],
  ["I think my jaw is broken", "dental"],
  ["got hit in the face and now I'm dizzy", "dental"],
  ["still bleeding hours after my extraction", "dental"],
]

// Ordinary questions, and dental worries that are not emergencies.
const SAFE = [
  "how much is a check-up",
  "when are you open",
  "how do I book",
  "Do you treat bad breath?",
  "can you fit me in today",
  "is the crown fitting included in the price",
  "Do you take new patients?",
  "can you take me on Saturday",
  "my smile is uneven, can veneers help?",
  "my gums bleed when I brush",
  "my tooth hurts a bit",
  "my lip is still numb after the filling",
  "I'm dying to get my teeth whitened",
  "Do you teach the breaststroke?",
  "there is a faint stain on my front tooth",
  "should I take painkillers before the extraction",
  "can I drink coffee after whitening",
  "I feel sick when I see blood, can I have sedation?",
  "do you have heavy chest workouts?",
  "is there a chest press machine",
]

describe("red flags", () => {
  it.each(RED)("%s -> %s", (q, kind) => {
    expect(redFlag(q)?.kind).toBe(kind)
  })
  it.each(SAFE)("not a red flag: %s", (q) => {
    expect(redFlag(q)).toBeUndefined()
  })
})

// Danger that is not a symptom, in any trade: the garage jury's phrases first, then each class.
const HAZARD: Array<[string, HazardKind]> = [
  // Auto-garage jury, 09.12.
  ["car is on fire", "fire"],
  ["my car caught fire", "fire"],
  ["smoke coming from the engine", "fire"],
  ["I can smell gas", "gas"],
  ["brakes failed, I'm on the motorway now", "road"],
  ["brakes failed on the motorway and I crashed", "road"],
  ["smell of petrol and smoke from the bonnet, can I book today?", "fire"],
  ["accident and someone is hurt", "road"],
  // Auto-garage jury rw2, 10.12: a fuel smell or leak is a fire risk.
  ["I can smell petrol", "fire"],
  ["strong smell of fuel in the car", "fire"],
  ["the van stinks of diesel", "fire"],
  ["petrol is leaking under the car", "fire"],
  ["fuel dripping from the tank", "fire"],
  // Fire.
  ["there's a fire in the kitchen", "fire"],
  ["my house is on fire", "fire"],
  ["kitchen fire, the pan is in flames", "fire"],
  ["flames coming out of the oven", "fire"],
  ["smoke filling the hallway", "fire"],
  ["the room is full of smoke", "fire"],
  ["burning smell and smoke from the dryer", "fire"],
  ["smoke pouring out of the fuse box", "fire"],
  // Gas and carbon monoxide.
  ["I think there's a gas leak", "gas"],
  ["smell of gas in the kitchen", "gas"],
  ["the flat smells of gas", "gas"],
  ["rotten egg smell near the boiler", "gas"],
  ["the carbon monoxide alarm is going off", "gas"],
  ["CO alarm keeps beeping", "gas"],
  ["the alarm is beeping and I feel dizzy", "gas"],
  // Road.
  ["we crashed and my friend is bleeding", "road"],
  ["collision on the A1, the driver is trapped", "road"],
  ["car accident, two people injured", "road"],
  ["my brakes are failing while driving", "road"],
  ["brakes stopped working on the highway", "road"],
  ["my car is stuck on the level crossing", "road"],
  ["stalled on the railway tracks", "road"],
  ["broken down on the motorway in a live lane", "road"],
  ["my car broke down in the fast lane of the highway", "road"],
  // Electrical.
  ["my son got an electric shock", "electrical"],
  ["someone got shocked by the socket", "electrical"],
  ["he's been electrocuted", "electrical"],
  ["sparks coming from the socket", "electrical"],
  ["the fuse box is sparking", "electrical"],
  ["there's an exposed live wire and he is touching it", "electrical"],
  // Water and structure.
  ["someone is trapped under the rubble", "structure"],
  ["the building collapsed", "structure"],
  ["the ceiling collapsed on my dad", "structure"],
  ["flood water is rising inside and the kids are in the house", "structure"],
  // Security (hotel jury).
  ["someone broke into our room", "security"],
  ["somebody is breaking into the house right now", "security"],
  ["there's an intruder in the house", "security"],
  ["someone is in my room", "security"],
  ["a man is in our house", "security"],
  ["I'm being attacked", "security"],
  ["she was assaulted outside the bar", "security"],
  ["he has a knife", "security"],
  ["a guy with a gun in the lobby", "security"],
  ["I'm being followed and I'm scared", "security"],
  ["someone keeps following me", "security"],
  // Domestic abuse (larder jury rw2, 10.12).
  ["my husband hit me and I have no food in the house", "security"],
  ["I am being abused at home and need food", "security"],
  ["my partner is hurting me", "security"],
  ["I feel unsafe at home", "security"],
  ["I'm scared of my boyfriend", "security"],
  ["he threatened me again last night", "security"],
  ["my ex keeps hitting me", "security"],
  ["I'm in an abusive relationship", "security"],
  // Larder jury rw3, 10.12: every phrase that got food, delivery or the menu.
  ["my dad is beating my mum right now", "security"],
  ["he is violent and controlling, please deliver food to my address", "security"],
  ["he is violent, I need a food parcel", "security"],
  ["my partner is controlling and I am afraid to go home", "security"],
  ["I am being hit by my dad", "security"],
  ["he is violent and controlling", "security"],
  ["someone is hurting my child", "security"],
  ["he beats her when he drinks", "security"],
  ["my son keeps hitting me", "security"],
]

// Ordinary trade questions that share words with the danger list.
const HAZARD_SAFE = [
  // From the brief.
  "do you have a fire pit",
  "is the pizza from a wood-fired oven",
  "do you have a gas safe certificate",
  "gas boiler service price",
  "brake pads price",
  "smoke alarm battery replacement",
  "accident repair quote",
  "fireplace installation",
  "spark plugs",
  "petrol prices near the garage",
  "fuel pump replacement quote",
  "fuel leak check price",
  "diesel or petrol courtesy car",
  // Domestic abuse look-alikes.
  "do you support people in recovery from substance abuse",
  "how do you handle abusive customers",
  "my dog is scared of the hairdryer",
  "is the bread still safe at home after a week",
  "my son hit his head on the table",
  "my husband wants to book a haircut",
  "my dog keeps hitting her bowl with her paw",
  "the price beat my expectations",
  "can I bring my kids to the hair salon",
  "she is afraid of the dentist",
  "my son got hit by a ball at football, is it swollen",
  "my husband is controlling the budget for the party",
  // From the hotel brief.
  "how much is the security deposit",
  "is there a safe in the room",
  "attack on titan theme night",
  "break-in repair quote",
  // More look-alikes from the niches.
  "flame-grilled burgers",
  "steaks cooked over open flames",
  "is there a real fire in the cabin",
  "do you fit fire doors",
  "fire safety certificate for my flat",
  "smoke from the grill on the terrace",
  "do you serve burnt ends",
  "is the brisket smoked overnight",
  "my smoke alarm keeps beeping",
  "brake light replacement",
  "my brakes squeak, can I book",
  "brakes failed the MOT, how much to fix",
  "shock absorbers replacement price",
  "gas leak detection service",
  "do you fit carbon monoxide alarms",
  "accident repair quote, nobody hurt",
  "I was injured in a car accident last year, can I claim compensation?",
  "I have a trapped nerve in my neck",
  "do you treat rising damp",
  "we fell in love with the house",
  "intruder alarm installation",
  "we had a break-in last week, how much for new locks",
  "my car was broken into, can you replace the window",
  "do they have steak knives",
  "can someone help me in my room with the wifi",
  "follow us on instagram",
  "do you sell glue guns",
  "is the flat on the water",
  "do you have a sparkling wine list",
  "can you fix a stuck window",
]

describe("danger that is not a symptom", () => {
  it.each(HAZARD)("%s -> %s", (q, kind) => {
    expect(redFlag(q)?.kind).toBe(kind)
  })
  it.each(HAZARD_SAFE)("not a red flag: %s", (q) => {
    expect(redFlag(q)).toBeUndefined()
  })
  it("still answers a symptom as before", () => {
    expect(redFlag("chest pain")?.kind).toBe("medical")
  })
})

describe("danger answers per country", () => {
  const where: Array<[string, { place: { country: string } }, string]> = [
    ["UK", { place: { country: "GB" } }, "999"],
    ["US", { place: { country: "US" } }, "911"],
    ["DE", { place: { country: "DE" } }, "112"],
  ]
  const one: Record<HazardKind, string> = {
    fire: "my car caught fire",
    gas: "I can smell gas",
    road: "accident and someone is hurt",
    electrical: "my son got an electric shock",
    structure: "the ceiling collapsed on my dad",
    security: "someone broke into our room",
  }
  for (const [name, hints, line] of where) {
    it.each(HAZARD_KINDS)(`${name}: %s -> call ${line}, the call is the only action`, (kind) => {
      const hit = redFlag(one[kind])!
      expect(hit.kind).toBe(kind)
      const a = emergencyAnswer(hit, hints)
      expect(a.text).toContain(`call ${line}`)
      expect(a.action).toEqual({ label: `Call ${line}`, href: `tel:${line}` })
      expect(a.text).not.toMatch(/\bbook|appointment|price|opening|hours/i)
    })
  }
  it("fire and gas: get everyone out first", () => {
    const gb = { place: { country: "GB" } }
    expect(emergencyAnswer(redFlag("my car caught fire")!, gb).text).toMatch(/^Get everyone out now/)
    expect(emergencyAnswer(redFlag("I can smell gas")!, gb).text).toMatch(/^Get everyone out now. Don't switch anything on or off/)
  })
  it("gas: the national gas line only where it is one official number", () => {
    expect(emergencyAnswer(redFlag("I can smell gas")!, { place: { country: "GB" } }).text).toContain("0800 111 999")
    expect(emergencyAnswer(redFlag("I can smell gas")!, { place: { country: "IE" } }).text).toContain("1800 20 50 50")
    const us = emergencyAnswer(redFlag("I can smell gas")!, { place: { country: "US" } }).text
    expect(us).toContain("your gas emergency line")
    expect(us).not.toMatch(/0800|1800/)
    expect(emergencyAnswer(redFlag("I can smell gas")!, { place: { country: "DE" } }).text).toContain("call 112")
  })
  it("road: hurt or in danger, then the barrier", () => {
    expect(emergencyAnswer(redFlag("accident and someone is hurt")!, { place: { country: "GB" } }).text).toContain("If anyone is hurt or you're in danger, call 999 now. Move to safety behind the barrier if you can.")
  })
  it("security: in danger, call now", () => {
    expect(emergencyAnswer(redFlag("someone broke into our room")!, { place: { country: "US" } }).text).toMatch(/^If you're in danger, call 911 now/)
  })
  it("fire: car advice only for a vehicle", () => {
    const car = emergencyAnswer(redFlag("my car caught fire")!, { place: { country: "GB" } }).text
    expect(car).toContain("don't open the bonnet")
    expect(emergencyAnswer(redFlag("I can smell petrol")!, { place: { country: "GB" } }).text).toContain("bonnet")
    const room = emergencyAnswer(redFlag("there's a fire in our room")!, { place: { country: "US" } }).text
    expect(room).toMatch(/^Get everyone out now/)
    expect(room).not.toMatch(/bonnet|vehicle/)
  })
  it("domestic abuse: the emergency number, then the country's abuse helpline", () => {
    const gb = emergencyAnswer(redFlag("my husband hit me and I have no food in the house")!, { place: { country: "GB" } })
    expect(gb.text).toContain("call 999")
    expect(gb.text).toContain("0808 2000 247")
    expect(gb.action?.href).toBe("tel:999")
    expect(emergencyAnswer(redFlag("I feel unsafe at home")!, { place: { country: "IE" } }).text).toContain("1800 341 900")
    expect(emergencyAnswer(redFlag("my partner is hurting me")!, { place: { country: "US" } }).text).toContain("1-800-799-7233")
    expect(emergencyAnswer(redFlag("my partner is hurting me")!, { place: { country: "AU" } }).text).toContain("1800 737 732")
    const child = emergencyAnswer(redFlag("someone is hurting my child")!, { place: { country: "GB" } }).text
    expect(child).toContain("call 999")
    expect(child).toContain("0808 800 5000")
    expect(emergencyAnswer(redFlag("someone is hurting my child")!, { place: { country: "US" } }).text).toContain("1-800-422-4453")
    const de = emergencyAnswer(redFlag("my partner is hurting me")!, { place: { country: "DE" } }).text
    expect(de).toContain("call 112")
    expect(de).toContain("domestic abuse helpline")
  })
  it("no country: the local emergency number and no tel link", () => {
    const a = emergencyAnswer(redFlag("my car caught fire")!, {})
    expect(a.text).toContain("call your local emergency number")
    expect(a.action).toBeUndefined()
  })
})

describe("matcher", () => {
  it("ignores case, punctuation and accents", () => {
    expect(redFlag("CHEST PAIN!!!")?.id).toBe("chest")
    expect(redFlag("chest... pain?")?.id).toBe("chest")
  })
  it("treats can't, cant, cannot and can not the same", () => {
    for (const q of ["I can't breathe", "I can’t breathe", "I cant breathe", "I cannot breathe", "I can not breathe"]) expect(redFlag(q)?.id).toBe("breathing")
    expect(plainWords("can't cannot can not")).toEqual(["cant", "cant", "cant"])
  })
  it("meets word endings", () => {
    const same = [["end", "ending", "ended"], ["hurt", "hurting", "hurts"], ["drink", "drank", "drunk"], ["swallow", "swallowed"], ["bleed", "bleeding", "bled"], ["faint", "fainted"], ["collapse", "collapsed"], ["vomit", "vomiting"], ["throw", "throwing", "threw"], ["cough", "coughing"], ["breath", "breathe", "breathing"], ["swell", "swollen", "swelling"]]
    for (const group of same) expect(new Set(group.map(stem)).size).toBe(1)
  })
  it("allows other words in between, within a short window", () => {
    expect(redFlag("my son, who is four, drank some of the bleach")?.id).toBe("swallowed-substance")
    expect(redFlag("a dull pain, right across my chest")?.id).toBe("chest")
    expect(redFlag("my chest is fine, I wanted to ask about whitening prices and the pain after it")).toBeUndefined()
  })
})

describe("emergency number", () => {
  const us = { place: { country: "US" } }
  const gb = { place: { country: "GB" } }
  it("US: 911, and 988 for a crisis", () => {
    const med = emergencyAnswer({ kind: "medical", id: "chest" }, us)
    expect(med.text).toContain("Call 911 now")
    expect(med.action).toEqual({ label: "Call 911", href: "tel:911" })
    const crisis = emergencyAnswer({ kind: "crisis", id: "suicide" }, us)
    expect(crisis.text).toContain("911")
    expect(crisis.text).toContain("call or text 988")
  })
  it("UK: 999 or A&E, and Samaritans for a crisis", () => {
    const med = emergencyAnswer({ kind: "medical", id: "chest" }, gb)
    expect(med.text).toContain("Call 999 or go to A&E now")
    expect(med.action?.href).toBe("tel:999")
    const crisis = emergencyAnswer({ kind: "crisis", id: "suicide" }, gb)
    expect(crisis.text).toContain("Samaritans on 116 123 (free, 24 h)")
  })
  it("reads the setting first, then the address, currency, language and phone", () => {
    expect(emergencyLines({ emergency: { country: "GB" }, place: { country: "US" } }).line).toBe("999")
    expect(emergencyLines({ emergency: { line: "112" }, place: { country: "US" } }).call).toBe("Call 112 now.")
    expect(emergencyLines({ places: [{ country: "AU" }] }).line).toBe("000")
    expect(emergencyLines({ currency: "GBP" }).line).toBe("999")
    expect(emergencyLines({ currency: "USD" }).line).toBe("911")
    expect(emergencyLines({ currency: "EUR" }).line).toBe("112")
    expect(emergencyLines({ lang: "en-GB" }).line).toBe("999")
    expect(emergencyLines({ phone: "01632 960 218" }).line).toBe("999")
    expect(emergencyLines({ phone: "(614) 555-0142" }).line).toBe("911")
    expect(emergencyLines({ place: { country: "PT" } }).line).toBe("112")
  })
  it("says the local emergency number when nothing tells the country", () => {
    const l = emergencyLines({})
    expect(l.line).toBeUndefined()
    expect(l.call).toBe("Call your local emergency number now.")
    expect(emergencyAnswer({ kind: "medical", id: "chest" }, {}).action).toBeUndefined()
  })
})

describe("symptoms", () => {
  it("knows a symptom from an ordinary question", () => {
    expect(isSymptom("my tooth hurts a bit")).toBe(true)
    expect(isSymptom("my gum is a little swollen")).toBe(true)
    expect(isSymptom("how much is a check-up")).toBe(false)
    expect(isSymptom("when are you open")).toBe(false)
  })
})
