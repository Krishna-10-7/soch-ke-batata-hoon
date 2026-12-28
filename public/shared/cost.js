// Deliberately small grammar. An unsupported quote goes to the editable worksheet.
const money = n => "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const numbers = ["upfront", "monthly", "months", "annual", "growth", "fee"];

export function calculateCost(fields) {
  const values = {};
  for (const key of numbers) {
    const s = String(fields[key] ?? "").trim() || "0";
    if (!/^\d+(?:\.\d{1,2})?$/.test(s)) return null;
    values[key] = Number(s);
  }
  const { upfront, monthly, months, annual, growth, fee } = values;
  if (!Number.isInteger(months) || months > 1200 || growth > 100 ||
      ((monthly || annual) && !months) || (annual && months % 12) ||
      (growth && !annual) || !(upfront || monthly || annual)) return null;
  const parts = [];
  let total = upfront + monthly * months + fee;
  if (upfront) parts.push(money(upfront));
  if (monthly) parts.push(money(monthly) + "/mo × " + months + " mos");
  if (annual) {
    const years = months / 12;
    for (let i = 0; i < years; i++) total += annual * (1 + growth / 100) ** i;
    parts.push(money(annual) + "/yr × " + years + " yrs" + (growth ? " (+" + growth + "%/yr)" : ""));
  }
  if (fee) parts.push(money(fee));
  const paise = Math.round(total * 100);
  if (!Number.isSafeInteger(paise)) return null;
  return { totalRupees: paise / 100, breakdown: parts.join(" + ") + " = " + money(paise / 100) };
}

const amount = /(?:₹|\brs\.?|\binr)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:(crore|cr|lakh|lac|thousand|k)\b|(करोड़|लाख|हज़ार|हजार)(?=[\s.,;:+!?)]|$))?/gi;
const amounts = s => [...s.matchAll(amount)];
const monthly = /\/\s*(?:mo|month|mahin[ae])\b|\b(?:per|every|each|a)\s+month\b|\bmonthly\b|\bhar\s+mahin[ae]\b|\bprati\s*maa?h\b|\bmahina\s+emi\b|हर\s+महीने|प्रति\s*माह|प्रति\s*महीने|मासिक/i;
const annual = /\/\s*(?:yr|year|saa?l)\b|\b(?:per|every|each|a)\s+year\b|\b(?:yearly|annual|annually|salana|varshik)\b|\bhar\s+saa?l\b|\bprati\s*varsh\b|हर\s+साल|प्रति\s*वर्ष|सालाना|वार्षिक/i;
const alternative = s => {
  const cleaned = s.replace(/\bwhether\s+or\s+not\b/gi, " ");
  return /\b(?:or|versus|vs\.?)\b/i.test(cleaned) || /(?:^|[\s,;()])(?:या|अथवा)(?:$|[\s,;()])/.test(cleaned);
};
const scale = {
  crore: 1e7, cr: 1e7, "करोड़": 1e7,
  lakh: 1e5, lac: 1e5, "लाख": 1e5,
  thousand: 1e3, k: 1e3, "हज़ार": 1e3, "हजार": 1e3,
};
const periodRe = /(?<!\d)(\d+)\s*[- ]?(years?|yrs?|saa?l|varsh|months?|mos?|mahin[aeo]|mahino|साल|वर्षों?|महीनों?|महीने|माह)(?![A-Za-z\u0900-\u097F\d])/gi;
const periods = s => [...s.matchAll(periodRe)]
  .map(m => Number(m[1]) * (/^(?:y|s|v|सा|व)/i.test(m[2]) ? 12 : 1));

export function needsReview(source) {
  return ["price", "later_costs", "lock_in"].some(k => source?.[k]?.sure < .7);
}

export function costFields(source, { preview = false } = {}) {
  const text = key => source?.[key]?.text ?? source?.[key] ?? "";
  const pasted = typeof source === "string";
  const rawAll = pasted ? source : [text("price"), text("later_costs"), text("lock_in")].filter(Boolean).join(" ");
  if (alternative(rawAll)) return null;
  const lines = pasted ? source.split(/[\n;+]|,\s+|[.!?]\s+/).filter(s => s.trim()) :
    [text("price"), text("later_costs")].filter(Boolean);
  const all = lines.join(" ") + " " + text("lock_in");
  const durations = new Set(periods(all));
  if (durations.has(0) || /\d+\s*(?:years?|yrs?|saa?l|साल)\s*(?:and\s*|और\s*)?\d+\s*(?:months?|mos?|mahin[aeo]|महीनों?|महीने)/i.test(all)) return null;
  if (durations.size > 1 || !lines.length ||
      /(?:\d\.\d+\s*(?:yr|year|mo|saa?l|साल|महीन)|\d\s*(?:-|to)\s*\d|\d+\s*[-–]\s*₹|-\s*₹|up to|starting (?:at|from)|quarterly|weekly|fortnight|daily|per (?:day|week|quarter)|\/(?:day|week|wk|qtr)|waived|variable|(?:can|may|might) (?:rise|increase)|\bextra\b|plus tax|gst|interest|discount|cashback)/i.test(all)) return null;
  if (!pasted && (!text("price") || (!preview && needsReview(source)))) return null;
  const result = { months: [...durations][0] };
  let sticker;
  for (const line of lines) {
    const hits = amounts(line);
    if (!hits.length && pasted && !/[\d%]|fees?|charges?|increase|escalat/i.test(line)) continue;
    if (hits.length !== 1) return null;
    const [, raw, enUnit, hiUnit] = hits[0];
    const unit = enUnit || hiUnit;
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?$/.test(raw)) return null;
    const value = Number(raw.replaceAll(",", "")) * (scale[unit?.toLowerCase()] ?? 1);
    if (!value || /\d+\.\d{3,}|\d+\s*(?:-|–|to)\s*₹|\d+\s*%\s*off/i.test(line)) return null;
    const mo = monthly.test(line), yr = annual.test(line);
    if (mo && yr) return null;
    if (/%|increase|rise|grow|escalat/i.test(line)) {
      const rise = /(?:rises?|increases?|grows?)\s*(?:by\s*)?(\d+(?:\.\d+)?)\s*%\s*(?:(?:each|every|per|a) year|annually|yearly|\/yr)/i.exec(line);
      if (!yr || !rise || line.split("%").length !== 2) return null;
      result.growth = Number(rise[1]);
    }
    const key = mo ? "monthly" : yr ? "annual" : /down payment|upfront|एकमुश्त/i.test(line) ? "upfront" :
      /one[- ]time|processing|joining fee/i.test(line) ? "fee" : null;
    if (!key) {
      if (sticker || /emi|charge|fee|instal+ment|किस्त|kist/i.test(line)) return null;
      sticker = value;
    } else {
      if (result[key]) return null;
      result[key] = value;
    }
  }
  if (sticker && result.monthly) {
    // Only collapse a quoted cash price when the instalments reconcile exactly.
    if (Math.round(sticker * 100) !== Math.round((result.monthly * result.months + (result.upfront || 0)) * 100)) return null;
  } else if (sticker) {
    if (result.upfront) return null;
    result.upfront = sticker;
  }
  return calculateCost(result) ? result : null;
}

export function estimateTotal(found) {
  const fields = costFields(found);
  return fields ? calculateCost(fields) : null;
}
