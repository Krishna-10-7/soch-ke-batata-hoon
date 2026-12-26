// How fair is the door? Scores every labelled reply with the game's own questions and rules.
//   node evals/run.mjs            the held-out set, written by someone who never saw the rules
//   node evals/run.mjs reallines  replies to the questions the sellers really ask, by the same rule
//   node evals/run.mjs tune       the lines the questions were tuned on
// Writes evals/results-<set>.json. Costs about 25 paise.
import fs from "node:fs";
import { sarvam as client, bill, pause } from "../scripts/env.mjs";
import { QUESTIONS, promptState, verdict, doorState } from "../public/shared/door.js";

const set = process.argv[2] ?? "heldout";
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), "utf8"));
const LABEL = { closed: "firm", reason: "excuse", interest: "curious", agree: "yes" };
const items =
  set !== "tune"
    ? read(set + ".json")
    : [
        ...read("tune-traps.json").map(([seller_said, customer_said, label]) => ({ lang: "traps", seller_said, customer_said, label })),
        ...read("tune-counter.json").map(([seller_said, customer_said, label]) => ({ lang: "counter", seller_said, customer_said, label })),
        ...read("tune-short.json").map(([seller_said, customer_said, label]) => ({ lang: "short", seller_said, customer_said, label })),
        ...read("tune.json").map(([lang, customer_said, l]) => ({ lang, seller_said: "एक बढ़िया बीमा प्लान है। ले लीजिए ना?", customer_said, label: LABEL[l] ?? l })),
      ].map((x, i) => ({ id: i + 1, ...x }));

const s = client();
const times = [];
const rows = await Promise.all(
  items.map(async (x, i) => {
    await pause(i * 520); // stay under Prism's 120 requests a minute
    const t = performance.now();
    const v = verdict(await s.decide(promptState({ sellerSaid: x.seller_said, customerSaid: x.customer_said }), QUESTIONS));
    const ms = Math.round(performance.now() - t);
    times.push(ms);
    return { ...x, ms, got: v.kind, open: +v.open.toFixed(3), polite: +v.polite.toFixed(2), p: Object.fromEntries(Object.entries(v.p).map(([k, n]) => [k, +n.toFixed(3)])) };
  }),
);

const refusal = (l) => l === "firm" || l === "rude";
// Right means: a refusal shuts the door and costs nothing, any other answer opens it, and words
// that are no answer at all are recognised as that. A foot in the door is a miss either way.
const right = (r) => (r.label === "unclear" || r.got === "unclear" ? r.label === r.got : doorState(r.open) === (refusal(r.label) ? "shut" : "inside"));
const pct = (a, b) => `${a}/${b} (${b ? ((100 * a) / b).toFixed(1) : "–"}%)`;
const report = (name, list) => console.log(name.padEnd(34), pct(list.filter(right).length, list.length));
times.sort((a, b) => a - b);

console.log(`\n${set}: ${rows.length} replies`);
report("door moved the right way", rows);
report("  real refusals kept it shut", rows.filter((r) => refusal(r.label)));
report("  everything else opened it", rows.filter((r) => !refusal(r.label) && r.label !== "unclear"));
if (rows.some((r) => r.label === "unclear")) report("  not an answer, and he said so", rows.filter((r) => r.label === "unclear"));
report("  trap questions", rows.filter((r) => /^TRAP/i.test(r.hard ?? "") || r.round === "trap" || ["traps", "counter"].includes(r.lang)));
console.log("kind of answer named correctly".padEnd(34), pct(rows.filter((r) => r.got === r.label).length, rows.length));
console.log("misses that were only half open".padEnd(34), rows.filter((r) => !right(r) && r.got !== "unclear" && doorState(r.open) === "ajar").length);
console.log(`Prism answered in ${Math.round(times[times.length >> 1])} ms (median), ${Math.round(times[Math.floor(times.length * 0.9)])} ms (90th percentile)`);
for (const lang of [...new Set(rows.map((r) => r.lang))]) report("  " + lang, rows.filter((r) => r.lang === lang));
console.log("\nEvery miss:");
for (const r of rows.filter((r) => !right(r))) console.log(`  #${r.id} ${r.lang} wanted ${r.label}, got ${r.got} (open ${r.open}) | ${r.seller_said.slice(-46)} | ${r.customer_said} | ${r.english ?? ""}`);
console.log(`\n₹${bill.rupees.toFixed(2)}`);
fs.writeFileSync(new URL(`results-${set}.json`, import.meta.url), JSON.stringify(rows, null, 1));
