// Paid, manual regeneration only. The website only serves the resulting MP3s.
// SARVAM_API_KEY and ffmpeg are required. Keep intermediate audio outside public/.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { LANGS } from "../public/shared/sellers.js";
import { sarvam, bill } from "./env.mjs";
import { scripts, roles } from "./story-script.mjs";

const client = process.argv.includes("--cached") ? null : sarvam();
const dir = fileURLToPath(new URL("../public/", import.meta.url));
const cache = join(tmpdir(), "soch-bike-speech");
mkdirSync(cache, { recursive: true });
mkdirSync(dir + "voice/story", { recursive: true });
const tracks = {};
const pcm = ["-f", "s16le", "-ac", "1", "-ar", "24000"];
async function speak(lang, text, role) {
  const { mehul, chacha, uncle, pinky } = LANGS[lang].voices;
  const friend = mehul !== chacha ? chacha : mehul !== uncle ? uncle : "shubh";
  const speaker = role === "ravi" ? mehul : ["aman", "thought"].includes(role) ? friend : pinky;
  const options = { lang, speaker, model: speaker === "shubh" ? "bulbul:v3" : "bulbul:v4-flash",
    pace: role === "thought" ? .91 : .97 };
  const hash = createHash("sha256").update(JSON.stringify([options, text])).digest("hex");
  const file = join(cache, hash + ".mp3");
  if (!existsSync(file)) {
    if (!client) throw Error("Missing cached clip");
    const bytes = await client.speak(text, options);
    writeFileSync(file, bytes);
  }
  return execFileSync("ffmpeg", ["-v", "error", "-i", file, ...pcm, "-"], { maxBuffer: 4_000_000 });
}
for (const [lang, { labels, lines }] of Object.entries(scripts)) {
  const parts = [], cues = [];
  let bytes = 0;
  const [title, ravi, aman, thought, survey, practice] = labels;
  const speakers = { ravi, aman, thought, survey, practice };
  for (let i = 0; i < roles.length; i++) {
    const role = roles[i], text = lines[i];
    let clip;
    try { clip = await speak(lang, text, role); }
    catch (e) { console.error(lang, role, "Failed", e.status || e.name); process.exit(1); }
    if (clip.length < 12000) throw Error("Short recording " + lang);
    const at = Math.round(bytes / 48);
    const gap = Buffer.alloc(48 * ([1, 3, 4, 6].includes(i) ? 650 : 360));
    // One mouth position per 80 ms, derived from the RMS of the actual speech.
    let mouth = "";
    if (role === "aman" || role === "ravi") {
      for (let start = 0; start < clip.length; start += 3840) {
        let sum = 0;
        const end = Math.min(start + 3840, clip.length);
        for (let k = start; k < end; k += 2) sum += (clip.readInt16LE(k) / 32768) ** 2;
        mouth += Math.min(9, Math.round(60 * Math.sqrt(sum * 2 / (end - start))));
      }
    }
    cues.push({ at, end: at + Math.round(clip.length / 48), role, speaker: speakers[role], text, mouth });
    parts.push(clip, gap);
    bytes += clip.length + gap.length;
  }
  execFileSync("ffmpeg", ["-v", "error", "-y", ...pcm, "-i", "-", "-codec:a", "libmp3lame", "-b:a", "64k",
    dir + "voice/story/" + lang + ".mp3"], { input: Buffer.concat(parts) });
  tracks[lang] = { title, cues };
  console.log(lang, Math.round(bytes / 48000) + "s", bill.calls, "calls");
}
if (Object.keys(tracks).length === Object.keys(LANGS).length) {
  writeFileSync(dir + "js/story-tracks.js", "// Generated with node scripts/build-stories.mjs\nexport const tracks = " + JSON.stringify(tracks, null, 2) + ";\n");
}
