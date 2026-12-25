// Records everything the game can play without a live call: each seller's lines, and for the
// quick replies the real verdict from Prism and the real comeback, exactly as the server makes them.
//   node scripts/record.mjs hi-IN            all sellers in one language
//   node scripts/record.mjs hi-IN mehul      just one
import fs from "node:fs";
import { sarvam as client, bill, pause } from "./env.mjs";
import { LANGS, SELLERS, pitchOf } from "../public/shared/sellers.js";
import { QUESTIONS, ROUNDS, promptState, verdict, doorState } from "../public/shared/door.js";
import { COMEBACK_SCHEMA, comebackMessages, honestGrab, speakable } from "../src/voice.js";

const lang = process.argv[2] ?? "hi-IN";
const only = process.argv[3];
const dir = new URL(`../public/voice/${lang}/`, import.meta.url);
const book = new URL(`../public/voice/${lang}.json`, import.meta.url);
const script = new URL(`../scripts/lines/${lang}.json`, import.meta.url);
fs.mkdirSync(dir, { recursive: true });

// Hindi lives in sellers.js. The other languages are in scripts/lines/<lang>.json.
const translated = fs.existsSync(script) ? JSON.parse(fs.readFileSync(script, "utf8")) : null;
if (lang !== "hi-IN" && !translated) throw new Error(`Write scripts/lines/${lang}.json, then check it with scripts/check-lines.mjs`);
const old = fs.existsSync(book) ? JSON.parse(fs.readFileSync(book, "utf8")) : { sellers: {} };
const s = client();

// a small queue keeps speech at five requests at a time
let busy = 0;
const line = [];
const spoken = new Map(); // what the last recording said, so unchanged lines are not paid for twice
for (const x of Object.values(old.sellers)) {
  for (const l of Object.values(x.lines)) spoken.set(l.audio, l.text);
  for (const c of Object.values(x.chips).flat()) if (c.back?.audio) spoken.set(c.back.audio, c.back.text);
}
const speak = (text, speaker, pace, file, pitch = 0) =>
  new Promise((done, fail) => {
    if (spoken.get(`/voice/${lang}/${file}`) === text && fs.existsSync(new URL(file, dir))) return done(`/voice/${lang}/${file}`);
    line.push(async () => {
      try {
        const bytes = await s.speak(speakable(text), { speaker, lang, pace, pitch });
        fs.writeFileSync(new URL(file, dir), bytes);
        done(`/voice/${lang}/${file}`);
      } catch (e) {
        fail(e);
      }
    });
    next();
  });
const next = async () => {
  if (busy >= 5 || !line.length) return;
  busy++;
  await line.shift()();
  busy--;
  next();
};

let n = 0;
const sellers = { ...old.sellers };
await Promise.all(
  SELLERS.filter((x) => !only || x.id === only).map(async (x) => {
    const src = translated ? translated[x.id] : x;
    const speaker = LANGS[lang].voices[x.id];
    const pace = x.voice.pace;
    const pitch = pitchOf(lang, x.id);
    const lines = {};
    const jobs = Object.entries(src.lines).map(async ([id, l]) => (lines[id] = { ...l, audio: await speak(l.text, speaker, pace, `${x.id}-${id}.mp3`, pitch) }));
    const chips = {};
    for (const { id: round } of ROUNDS) {
      chips[round] = [];
      src.chips[round].forEach((c, i) =>
        jobs.push(
          (async () => {
            await pause(n++ * (c.back ? 520 : 1100));
            const sellerSaid = src.lines[round].text;
            const t = Date.now();
            const v = verdict(await s.decide(promptState({ sellerSaid, customerSaid: c.text }), QUESTIONS));
            const ms = Date.now() - t;
            // Comebacks are scripted. Where one is missing, the chat model writes it, as in live play.
            let back = c.back ?? null;
            for (let k = 0; k < 3 && !back; k++) {
              try {
                const r = await s.chat(comebackMessages({ persona: x.persona, lang, sellerSaid, said: c.text, kind: v.kind }), { schema: COMEBACK_SCHEMA, temperature: 0.8, maxTokens: 260 });
                if (LANGS[lang].script.test(r.say)) back = { grab: v.open < 0.5 ? "" : honestGrab(r.grab, c.text), text: speakable(r.say), en: r.say_en };
              } catch {}
            }
            const audio = back ? await speak(back.text, speaker, pace, `${x.id}-${round}-${i}.mp3`, pitch) : null;
            chips[round][i] = { ...c, verdict: { kind: v.kind, open: +v.open.toFixed(3), ahead: typeof v.ahead === "number" ? +v.ahead.toFixed(3) : null, polite: +v.polite.toFixed(3), p: Object.fromEntries(Object.entries(v.p).map(([a, b]) => [a, +b.toFixed(3)])), model: "sarvam-prism", ms }, back: back && { ...back, audio } };
          })(),
        ),
      );
    }
    await Promise.all(jobs);
    sellers[x.id] = { name: src.name ?? x.name, lines, chips };
  }),
);
fs.writeFileSync(book, JSON.stringify({ lang, recorded: new Date().toISOString().slice(0, 10), sellers }, null, 1));
for (const [id, v] of Object.entries(sellers)) {
  if (only && id !== only) continue;
  console.log("\n" + id);
  for (const { id: round } of ROUNDS) for (const c of v.chips[round]) console.log(` ${round.padEnd(5)} ${c.verdict.kind.padEnd(7)} ${doorState(c.verdict.open).padEnd(6)} ${c.verdict.open.toFixed(2)} | ${c.text} -> [${c.back?.grab}] ${c.back?.text} | ${c.back?.en}`);
}
console.log(`₹${bill.rupees.toFixed(2)}`);
