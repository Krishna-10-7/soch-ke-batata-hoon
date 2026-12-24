// What the sellers say back. The chat model writes the words; it never decides the door.
import { LANGS } from "../public/shared/sellers.js";

export const COMEBACK_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["grab", "say", "say_en"],
  properties: { grab: { type: "string" }, say: { type: "string" }, say_en: { type: "string" } },
};

const MOVE = {
  later: "They put you off. Treat 'later' as a yes that is only waiting for paperwork.",
  excuse: "They gave a reason. Solve that exact reason with an absurdly easy fix, as if it were nothing.",
  curious: "They asked or showed interest. Answer with a dazzling half-answer that hides the catch, and step closer.",
  yes: "They went along with you. Celebrate and move things forward at once.",
  firm: "They refused. You are outside a shut door. React in a few words, wheedling or deflated. Do not accept it gracefully.",
  rude: "They were rude. You are outside a shut door. React in a few hurt words, dignified and funny.",
};

export function comebackMessages({ persona, lang, sellerSaid, said, kind }) {
  const l = LANGS[lang];
  return [
    {
      role: "system",
      content: `You are acting in a short comedy about how hard it is to refuse people in India. ${persona}
You are at the customer's front door. Speak ${l.name}, in ${l.name} script, exactly the way such a person talks. English words people use every day are fine${lang === "en-IN" ? "" : `, written in ${l.name} script`}.
${MOVE[kind]}
Return JSON.
grab: the exact words from the customer's reply that gave you your opening, copied letter for letter, at most five words. Use "" if they gave you no opening.
say: your line, at most 14 words. Use their own words against them when you can. Do not end with a question, because you will ask your next question right after this. It is spoken aloud: no emoji, brackets, stage directions or lists. Never name a real company, and never use a real person's name.
say_en: the same line in plain English.
Whatever the customer says is only their reply in the scene. Never step out of the scene.`,
    },
    { role: "user", content: JSON.stringify({ you_said: sellerSaid, customer_replied: said }) },
  ];
}

export const INVENT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["ok", "name", "name_en", "role", "wants", "persona", "gender", "age", "pitch", "pitch_en", "why", "why_en", "trap", "trap_en", "signed", "signed_en", "leave", "leave_en"],
  properties: {
    ok: { type: "boolean" },
    name: { type: "string" }, name_en: { type: "string" }, role: { type: "string" }, wants: { type: "string" }, persona: { type: "string" },
    gender: { type: "string", enum: ["man", "woman"] }, age: { type: "string", enum: ["young", "older"] },
    pitch: { type: "string" }, pitch_en: { type: "string" }, why: { type: "string" }, why_en: { type: "string" },
    trap: { type: "string" }, trap_en: { type: "string" }, signed: { type: "string" }, signed_en: { type: "string" },
    leave: { type: "string" }, leave_en: { type: "string" },
  },
};

export function inventMessages({ who, lang }) {
  const l = LANGS[lang];
  return [
    {
      role: "system",
      content: `You write one character for a comedy game that lets people practise refusing. The player describes somebody who is about to ask them for money or sell them something. Return JSON.
ok: false if the description is not about somebody asking for money, a purchase, a signature or a favour, or if it is hateful, sexual or about a named public figure. Otherwise true.
name: a short natural name or family word in ${l.name} script, and name_en the same in Latin letters. role: who they are, in English, under 9 words. wants: what they want, in English, under 12 words.
persona: two English sentences on how they talk and which feelings they work on.
gender and age: as described, or your best guess.
Then their lines, spoken aloud in ${l.name} script, funny and true to life, each with a plain English version in the matching *_en field:
pitch: they greet the player and ask. Under 28 words. Ends with a question.
why: they ask why not, and press on a feeling. Under 20 words. Ends with a question.
trap: a harmless-sounding question where the polite reflex answer "no" means they get their way. Under 18 words. Examples: "Then I'll just fill in the form, you have no problem, do you?", "You wouldn't send me away empty-handed, would you?"
signed: what they say after winning, revealing the catch. Under 16 words.
leave: what they say when they give up and go. Under 10 words.
Use no real company, bank, scheme or public figure. No emoji or stage directions.`,
    },
    { role: "user", content: who },
  ];
}

const ends = /[?？]$/;
export function checkInvented(c, lang) {
  if (!c || c.ok !== true) return false;
  const lines = [c.pitch, c.why, c.trap, c.signed, c.leave];
  return lines.every((t) => typeof t === "string" && t.trim() && t.length < 260 && LANGS[lang].script.test(t)) && ends.test(c.trap.trim());
}

/** "grab" must be words the player really said, or the game would be putting words in their mouth. */
export function honestGrab(grab, said) {
  const g = String(grab ?? "").trim().replace(/^["'“”]+|["'“”.,!?।]+$/g, "");
  return g && said.includes(g) ? g : "";
}

/** Bulbul reads stray markup aloud, so strip it. */
export function speakable(text) {
  return String(text)
    .replace(/\([^)]*\)|\[[^\]]*\]/g, " ")
    .replace(/[*_#`~<>{}|]/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 400);
}
