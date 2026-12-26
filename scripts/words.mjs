// The interface in another language.   node scripts/words.mjs ta-IN [key,key]      (about ₹0.35)
// Buttons and labels are written by hand in words/labels.json. The longer lines are translated by
// Gemma 4 on Sarvam's Token Factory, which also says in English what it wrote, so that somebody who
// cannot read the language can still see whether the meaning survived. Hindi is all by hand.
import fs from "node:fs";
import { bill, pause, sarvam } from "./env.mjs";
import { PLAIN } from "./words/sentences.mjs";
import { LANGS } from "../public/shared/sellers.js";

const lang = process.argv[2];
const order = ["hi-IN", "ta-IN", "te-IN", "kn-IN", "ml-IN", "bn-IN", "mr-IN", "gu-IN", "pa-IN", "od-IN"];
if (!order.includes(lang)) throw new Error("Which language? For example ta-IN");
const l = LANGS[lang];
const file = new URL(`../public/words/${lang}.json`, import.meta.url);
const out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};
const labels = JSON.parse(fs.readFileSync(new URL("words/labels.json", import.meta.url), "utf8"));
for (const [k, list] of Object.entries(labels)) out[k] = list[order.indexOf(lang)];

const only = process.argv[3]?.split(",");
const keys = lang === "hi-IN" ? [] : Object.keys(PLAIN).filter((k) => (only ? only.includes(k) : !out[k]));
const english = (k) => PLAIN[k].replace("{phrase}", l.phrase);
const slots = (x) => (x.match(/\{\w+\}/g) ?? []).sort().join();
const back = {};
const s = sarvam();
const SIZE = 8;
await Promise.all(Array.from({ length: Math.ceil(keys.length / SIZE) }, async (_, c) => {
  await pause(c * 900);
  let left = keys.slice(c * SIZE, (c + 1) * SIZE);
  for (let i = 0; i < 4 && left.length; i++) {
    const fields = left.flatMap((k) => [k, k + "_back"]);
    try {
      const r = await s.chat([
        { role: "system", content: `Translate these lines of a warm, funny phone game into ${l.name}, in ${l.name} script. Sound like a friendly native speaker talking, not like a textbook, and use the respectful "you". Keep the whole meaning. Never leave English words in Latin letters except Prism, Saaras, Sarvam and ms. Copy anything in {curly brackets} exactly, and add no other brackets. For every key also give key_back: a literal English translation of what you wrote.` },
        { role: "user", content: JSON.stringify(Object.fromEntries(left.map((k) => [k, english(k)]))) },
      ], { model: "gemma4", schema: { type: "object", additionalProperties: false, required: fields, properties: Object.fromEntries(fields.map((f) => [f, { type: "string" }])) }, temperature: 0.25, maxTokens: 3000, timeoutMs: 45_000 });
      left = left.filter((k) => {
        const v = r[k]?.trim() ?? "";
        const latin = /[A-Za-z]{3,}/.test(v.replace(/\{\w+\}|Prism|Saaras|Sarvam|RBI/g, ""));
        if (!v || latin || slots(v) !== slots(english(k)) || !l.script.test(v)) return true;
        out[k] = v;
        back[k] = r[k + "_back"];
        return false;
      });
    } catch { await pause(6000 + 4000 * i); }
  }
  if (left.length) console.log("still missing:", left.join());
}));
fs.writeFileSync(file, JSON.stringify(out, null, 1) + "\n");
for (const [k, v] of Object.entries(back)) console.log(k.padEnd(16), v);
console.log(lang, Object.keys(out).length, "lines", `₹${bill.rupees.toFixed(2)}`);
