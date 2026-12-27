// The paper a seller leaves behind: a flyer, a policy, a membership form. Document AI finds what
// they hope you will not read, and where on the page it is hiding.
import { clean } from "./text.js";

const ask = (description) => ({ type: "string", description });

/** What to look for. Everything except the first three is small print. */
export const PAPER_SCHEMA = {
  type: "object",
  properties: {
    what: ask("What is being sold or asked for, in under 12 English words"),
    seller: ask("Name of the company or person selling"),
    price: ask("The main price or amount to pay, with the rupee sign, as printed"),
    lock_in: ask("How long the buyer is bound: lock-in, tenure, or number of years, in English"),
    later_costs: ask("Charges that come later or every year, such as maintenance, renewal, premium or processing fees, and how they rise, in English"),
    refund: ask("What the refund, cancellation or surrender terms say, in English"),
    not_included: ask("What is left out of the offer, or the times it cannot be used, in English"),
    consent: ask("Any wording that turns a small act, such as sharing a phone number, a signature or silence, into agreement, in English"),
    pressure: ask("Words that hurry the reader, such as today only, in English"),
  },
};
export const SMALL_PRINT = ["lock_in", "later_costs", "refund", "not_included", "consent", "pressure"];

/** What kind of picture this really is, from its first bytes. */
export function imageType(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  return null;
}

/** Keeps the answers that were really found on the page, each with the box to draw round it. */
export function findings(reply) {
  const out = {};
  for (const key of Object.keys(PAPER_SCHEMA.properties)) {
    const text = clean(reply?.result?.[key], 240);
    const note = reply?.annotations?.[key];
    if (!text || /^(null|none|n\/?a|not (mentioned|found|specified|stated|available).*)\.?$/i.test(text) || !(note?.confidence >= 0.35)) continue;
    const at = note.sources?.[0];
    const box = [at?.bbox_norm, at?.region_norm].find((b) => Array.isArray(b) && b.length === 4 && b.every((n) => Number.isFinite(n) && n >= 0 && n <= 1) && b[2] > b[0] && b[3] > b[1]);
    out[key] = { text, sure: Math.round(note.confidence * 100) / 100, box: box ? box.map((n) => Math.round(n * 1e4) / 1e4) : null };
  }
  return out;
}

/** The paper as a description of whoever will turn up with it. */
export function describe(found) {
  const say = (key, before) => (found[key] ? ` ${before} ${found[key].text}` : "");
  return clean(`Somebody${say("seller", "from")} is selling${say("what", "")}${say("price", "for")}.${say("pressure", "They hurry people with:")}`, 500);
}

export { estimateTotal } from "../public/shared/cost.js";
