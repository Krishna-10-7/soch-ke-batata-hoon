// Does the spare trap really catch a careless "no" in every language?  node scripts/check-traps.mjs   (about ₹0.02)
import { bill, pause, sarvam } from "./env.mjs";
import { judge } from "../src/judge.js";
import { REFLEX_NO, SPARE_TRAP, usableTraps } from "../src/voice.js";
const s = sarvam();
const rows = await Promise.all(Object.entries(SPARE_TRAP).map(async ([lang, t], i) => {
  await pause(i * 400);
  return { lang, open: (await judge(s, t.text, REFLEX_NO[lang])).open, fits: usableTraps({ traps: [t] }, lang).length === 1 };
}));
for (const r of rows) console.log(r.lang, r.open.toFixed(2), r.open >= 0.7 && r.fits ? "ok" : "FAILS");
console.log(`₹${bill.rupees.toFixed(2)}`);
if (rows.some((r) => r.open < 0.7 || !r.fits)) process.exit(1);
