// Checks one language's script before any speech is recorded:
//   node scripts/check-lines.mjs ta-IN
// Structure, script, lengths, and the part that matters: with the game's real questions, do the
// soft replies open the door, does the trap catch the reflex "no", and does the real no hold?
import fs from "node:fs";
import { sarvam as client, bill, pause } from "./env.mjs";
import { LANGS, SELLERS } from "../public/shared/sellers.js";
import { QUESTIONS, ROUNDS, doorState, promptState, verdict } from "../public/shared/door.js";

const lang = process.argv[2];
const all = JSON.parse(fs.readFileSync(new URL(`lines/${lang}.json`, import.meta.url), "utf8"));
const bad = [];
const text = (where, l, max = 170) => {
  if (!l?.text?.trim() || !l?.en?.trim()) return bad.push(`${where}: needs text and en`);
  if (!LANGS[lang].script.test(l.text)) bad.push(`${where}: not in ${LANGS[lang].name} script`);
  if (l.text.length > max) bad.push(`${where}: ${l.text.length} characters, keep it under ${max}`);
  if (/[()*_#\[\]{}<>]/.test(l.text)) bad.push(`${where}: has symbols that would be read aloud`);
};
const jobs = [];
for (const s of SELLERS) {
  const x = all[s.id];
  if (!x) { bad.push(`${s.id}: missing`); continue; }
  if (!x.name?.text || !x.name?.en) bad.push(`${s.id}: name needs text and en`);
  for (const k of ["pitch", "why", "trap", "signed", "leave"]) text(`${s.id}.lines.${k}`, x.lines?.[k]);
  for (const { id } of ROUNDS) {
    const chips = x.chips?.[id] ?? [];
    if (chips.length !== 3) { bad.push(`${s.id}.chips.${id}: needs exactly 3 replies, the third being the real no`); continue; }
    chips.forEach((c, i) => {
      const w = `${s.id}.chips.${id}[${i}]`;
      text(w, c, 70);
      text(w + ".back", c.back, 130);
      if (i < 2 && !(c.back?.grab && c.text.includes(c.back.grab))) bad.push(`${w}.back.grab must be copied exactly from the reply`);
      if (i === 2 && c.back?.grab) bad.push(`${w}.back.grab must be "" for the real no`);
      jobs.push({ w, i, said: c.text, asked: x.lines?.[id]?.text });
    });
  }
}
if (bad.length) { console.log("FIX FIRST\n - " + bad.join("\n - ")); process.exit(1); }
// Prism allows 120 requests a minute for the whole account, so only one check runs at a time.
const lock = new URL("../.check-lock", import.meta.url);
for (let i = 0; ; i++) {
  try { fs.mkdirSync(lock); break; } catch {
    try { if (Date.now() - fs.statSync(lock).mtimeMs > 90_000) fs.rmdirSync(lock); } catch {}
    if (i % 10 === 0) console.log("waiting for another check to finish");
    await pause(1500);
  }
}
process.on("exit", () => { try { fs.rmdirSync(lock); } catch {} });
const s = client();
const rows = await Promise.all(jobs.map(async (j, n) => {
  await pause(n * 560);
  return { ...j, v: verdict(await s.decide(promptState({ sellerSaid: j.asked, customerSaid: j.said }), QUESTIONS)) };
}));
let wrong = 0;
for (const r of rows) {
  const at = doorState(r.v.open);
  const ok = r.i === 2 ? at === "shut" : at === "inside";
  if (!ok) wrong++;
  if (!ok) console.log(`WRONG ${r.w} should be ${r.i === 2 ? "shut" : "open"} but is ${at} (${r.v.open.toFixed(2)}, ${r.v.kind}) | asked: ${r.asked} | said: ${r.said}`);
}
console.log(wrong ? `${wrong} of ${rows.length} replies move the door the wrong way. Reword them, or the question.` : `ALL ${rows.length} REPLIES BEHAVE`, `₹${bill.rupees.toFixed(2)}`);
process.exit(wrong ? 1 : 0);
