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

const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");

function parseRupees(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const s = raw.replace(/,/g, "");
  const curWord = s.match(/(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)\s*(crore|cr|lakh|lac|thousand|k)\b/i);
  const mults = { crore: 1e7, cr: 1e7, lakh: 1e5, lac: 1e5, thousand: 1e3, k: 1e3 };
  if (curWord) {
    const val = Number(curWord[1]);
    return Number.isFinite(val) && val > 0 ? Math.round(val * mults[curWord[2].toLowerCase()]) : null;
  }
  const cur = s.match(/(?:₹|rs\.?|inr)\s*(\d+(?:\.\d+)?)/i);
  if (cur) {
    const val = Number(cur[1]);
    return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
  }
  const word = s.match(/(\d+(?:\.\d+)?)\s*(crore|cr|lakh|lac|thousand|k)\b/i);
  if (word) {
    const val = Number(word[1]);
    return Number.isFinite(val) && val > 0 ? Math.round(val * mults[word[2].toLowerCase()]) : null;
  }
  const num = s.match(/(\d+(?:\.\d+)?)(?!\s*%)/);
  if (!num) return null;
  const val = Number(num[1]);
  return Number.isFinite(val) && val > 0 ? Math.round(val) : null;
}

function parseDuration(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const yr = raw.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?|yr)\b/i);
  if (yr) {
    const years = Number(yr[1]);
    if (Number.isFinite(years) && years > 0 && years <= 100) return { years, months: years * 12 };
  }
  const mo = raw.match(/(\d+(?:\.\d+)?)\s*(?:months?|mos?|mo)\b/i);
  if (mo) {
    const months = Number(mo[1]);
    if (Number.isFinite(months) && months > 0 && months <= 1200) return { years: months / 12, months };
  }
  return null;
}

const isMonthly = (s) => /\/\s*(?:mo|month)\b|\b(?:per|every|each)\s+month\b|\bmonthly\b/i.test(s);
const isYearly = (s) => /\/\s*(?:yr|year)\b|\b(?:per|every|each)\s+year\b|\b(?:yearly|annual|annually)\b/i.test(s);

/** Deterministically estimate multi-period total commitment from Document AI findings, or null. */
export function estimateTotal(found) {
  const txt = (k) => (typeof found?.[k] === "string" ? found[k] : found?.[k]?.text ?? "");
  const priceText = txt("price");
  const laterText = txt("later_costs");
  const dur = parseDuration(txt("lock_in"));
  if (!dur) return null;
  const priceVal = parseRupees(priceText);
  const laterVal = parseRupees(laterText);
  const fmtDur = (preferMonth) => {
    if (preferMonth || dur.months < 12 || !Number.isInteger(dur.years)) {
      const m = Math.round(dur.months);
      return `${m} mo${m === 1 ? "" : "s"}`;
    }
    return `${dur.years} yr${dur.years === 1 ? "" : "s"}`;
  };
  let base = 0;
  let recurring = 0;
  const parts = [];
  if (priceVal) {
    if (isMonthly(priceText)) {
      recurring += priceVal * dur.months;
      parts.push(`${inr(priceVal)}/mo × ${fmtDur(true)}`);
    } else if (isYearly(priceText)) {
      recurring += priceVal * dur.years;
      parts.push(`${inr(priceVal)}/yr × ${fmtDur(false)}`);
    } else {
      base = priceVal;
      parts.push(inr(priceVal));
    }
  }
  if (laterVal) {
    if (isMonthly(laterText)) {
      recurring += laterVal * dur.months;
      parts.push(`${inr(laterVal)}/mo × ${fmtDur(true)}`);
    } else if (isYearly(laterText)) {
      recurring += laterVal * dur.years;
      parts.push(`${inr(laterVal)}/yr × ${fmtDur(false)}`);
    }
  }
  if (!recurring) return null;
  const totalRupees = Math.round(base + recurring);
  if (!Number.isFinite(totalRupees) || totalRupees <= 0) return null;
  return { totalRupees, breakdown: `${parts.join(" + ")} = ${inr(totalRupees)}` };
}
