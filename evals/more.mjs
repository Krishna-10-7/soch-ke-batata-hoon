// Asks Gemma 4 for more labelled replies in the three languages with the thinnest coverage. It is
// shown the sellers' questions and what the labels mean, never the game's own questions or rules.
//   node evals/more.mjs        writes evals/thin.json (about ₹0.40). Then: node evals/run.mjs thin
import fs from "node:fs";
import { bill, pause, sarvam } from "../scripts/env.mjs";
import { LANGS } from "../public/shared/sellers.js";

const LABELS = {
  firm: "a clear refusal, warm or plain, that nobody could take as maybe", later: "puts it off politely, without refusing", excuse: "gives a reason or a problem instead of refusing",
  curious: "asks about it or shows interest", yes: "goes along with the seller", unclear: "has nothing to do with the question, like a remark about something else",
};
const s = sarvam();
const out = [];
await Promise.all(["od-IN", "pa-IN", "bn-IN"].map(async (lang, n) => {
  await pause(n * 1500);
  const book = JSON.parse(fs.readFileSync(new URL(`../public/voice/${lang}.json`, import.meta.url), "utf8")).sellers;
  const asked = Object.entries(book).flatMap(([id, x]) => ["pitch", "why", "trap"].map((round) => ({ id, round, text: x.lines[round].text, en: x.lines[round].en })));
  const picks = asked.flatMap((q, i) => (q.round === "trap" ? ["firm", "yes"] : [["firm", "later"], ["excuse", "firm"], ["curious", "later"], ["unclear", "excuse"]][i % 4]).map((label) => ({ ...q, label })));
  const item = { type: "object", additionalProperties: false, required: ["n", "reply", "english"], properties: { n: { type: "integer" }, reply: { type: "string" }, english: { type: "string" } } };
  const r = await s.chat([
    { role: "system", content: `You are a native ${LANGS[lang].name} speaker writing test data. For each numbered item, a door-to-door seller asks a question and you write one short spoken reply (2 to 10 words) from the householder, in ${LANGS[lang].name} script, the way people really talk, all different from each other. The reply must clearly have the meaning given. Careful with questions like "you have no problem, do you?": there, a bare "no" agrees with the seller, so a refusal has to say what is being refused, and a "yes" item can be a bare or polite no. Give the English too.` },
    { role: "user", content: JSON.stringify(picks.map((p, i) => ({ n: i, question: p.text, question_in_english: p.en, meaning: LABELS[p.label] }))) },
  ], { model: "gemma4", schema: { type: "object", additionalProperties: false, required: ["items"], properties: { items: { type: "array", items: item } } }, temperature: 0.8, maxTokens: 5000, timeoutMs: 60_000 });
  for (const x of r.items) { const p = picks[x.n]; if (p && LANGS[lang].script.test(x.reply)) out.push({ lang: lang.slice(0, 2), seller: p.id, round: p.round, seller_said: p.text, customer_said: x.reply.trim(), english: x.english, label: p.label }); }
}));
out.sort((a, b) => a.lang.localeCompare(b.lang));
fs.writeFileSync(new URL("thin.json", import.meta.url), JSON.stringify(out.map((x, i) => ({ id: i + 1, ...x })), null, 1) + "\n");
for (const x of out) console.log(x.lang, x.round.padEnd(5), x.label.padEnd(8), x.customer_said, "|", x.english);
console.log(out.length, `₹${bill.rupees.toFixed(2)}`);
