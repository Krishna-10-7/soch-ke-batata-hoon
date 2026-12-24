// The held-out replies again, this time out loud: Bulbul speaks each one, Saaras hears it, Prism
// judges it. Every second clip has hiss and hum added at about 10 dB below the voice.
//   node evals/spoken.mjs            100 replies, about 9 rupees
// The voices are synthetic. This is a check of the pipeline, not a replacement for real people.
import fs from "node:fs";
import { sarvam as client, bill, pause } from "../scripts/env.mjs";
import { QUESTIONS, doorState, promptState, verdict } from "../public/shared/door.js";
import { loudness, seconds } from "../src/wav.js";

const all = JSON.parse(fs.readFileSync(new URL("heldout.json", import.meta.url), "utf8")).filter((x) => x.id % 2 === 0);
// people who are not in the cast
const VOICES = {
  hi: ["kabir_hi_conversational", "roopa_hi_conversational", "manan_hi_conversational", "ritu_hi_conversation"], hinglish: ["ishita_enhi_companion", "shubh_enhi_companion"],
  ta: ["meenakshi_ta_narration", "arun_ta_customer"], te: ["kavitha_te_conversation", "raviteja_te_narration"], bn: ["roopa_bn_conversational", "arnab_bn_conversation"], kn: ["chaitra_kn_conversation", "darshan_kn_customer"],
  mr: ["neha_mr_narration", "nilesh_mr_conversation"], gu: ["pooja_gu_conversational", "bhavik_gu_conversation"], ml: ["nimisha_ml_companion", "sreejith_ml_customer"], pa: ["harpreet_pa_narration", "anand_pa_customer"], or: ["rashmita_or_companion", "ashis_or_customer"], en: ["roopa_en_conversational", "deven_en_conversation"],
};
const CODE = { hi: "hi-IN", hinglish: "hi-IN", ta: "ta-IN", te: "te-IN", bn: "bn-IN", kn: "kn-IN", mr: "mr-IN", gu: "gu-IN", ml: "ml-IN", pa: "pa-IN", or: "od-IN", en: "en-IN" };
const s = client();
const lag = [];

function dirty(wav) {
  const out = Uint8Array.from(wav);
  const v = new DataView(out.buffer);
  const level = loudness(out) * 32768 * 0.32;
  let seed = 7;
  for (let i = 44, t = 0; i + 1 < out.length; i += 2, t++) {
    seed = (seed * 16807) % 2147483647;
    const n = (seed / 1073741823.5 - 1) * level * 1.2 + Math.sin(t * 0.0393) * level * 0.5;
    v.setInt16(i, Math.max(-32768, Math.min(32767, v.getInt16(i, true) + n)), true);
  }
  return out;
}

const rows = await Promise.all(all.map(async (x, i) => {
  await pause(i * 560);
  try {
    const voices = VOICES[x.lang];
    let wav = await s.speak(x.customer_said, { speaker: voices[i % voices.length], lang: CODE[x.lang], codec: "wav", rate: 16000 });
    const noisy = i % 2 === 1;
    if (noisy) wav = dirty(wav);
    const t = performance.now();
    const h = await s.listen(wav, { mime: "audio/wav", mode: "codemix", lang: "unknown", seconds: seconds(wav) });
    const v = verdict(await s.decide(promptState({ sellerSaid: x.seller_said, customerSaid: h.text }), QUESTIONS));
    lag.push(performance.now() - t);
    return { ...x, noisy, heard: h.text, got: v.kind, open: +v.open.toFixed(3) };
  } catch (err) {
    return { ...x, error: String(err.message).slice(0, 120) };
  }
}));
const ok = rows.filter((r) => !r.error);
const refusal = (l) => l === "firm" || l === "rude";
const right = (r) => refusal(r.label) === (doorState(r.open) !== "inside");
const show = (name, l) => console.log(name.padEnd(30), `${l.filter(right).length}/${l.length} (${((100 * l.filter(right).length) / l.length).toFixed(1)}%)`);
lag.sort((a, b) => a - b);
console.log(`\nspoken: ${ok.length} replies${rows.length - ok.length ? `, ${rows.length - ok.length} failed calls` : ""}`);
show("door moved the right way", ok);
show("  clean", ok.filter((r) => !r.noisy));
show("  with noise", ok.filter((r) => r.noisy));
show("  real refusals kept it shut", ok.filter((r) => refusal(r.label)));
show("  everything else opened it", ok.filter((r) => !refusal(r.label)));
console.log(`Saaras and Prism together: ${Math.round(lag[lag.length >> 1])} ms (median), ${Math.round(lag[Math.floor(lag.length * 0.9)])} ms (90th percentile)`);
for (const r of ok.filter((r) => !right(r))) console.log(`  miss #${r.id} ${r.lang}${r.noisy ? " noisy" : ""} ${r.label} -> ${r.got} ${r.open} | said: ${r.customer_said} | heard: ${r.heard}`);
for (const r of rows.filter((r) => r.error)) console.log("  failed", r.id, r.error);
console.log(`₹${bill.rupees.toFixed(2)}`);
fs.writeFileSync(new URL("results-spoken.json", import.meta.url), JSON.stringify(rows, null, 1));
