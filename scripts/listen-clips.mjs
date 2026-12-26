// The voice in "Watch it listen", one long doubtful sentence in every language.   node scripts/listen-clips.mjs   (about ₹2)
import fs from "node:fs";
import { bill, sarvam } from "./env.mjs";
// None of these voices plays a seller, so nobody seems to be talking to themselves.
const SAID = {
  "hi-IN": ["roopa_hi_conversational", "अच्छा… मैं ना… सोच के बताता हूँ।"], "en-IN": ["roopa_en_conversational", "Okay… you know what… let me think about it and tell you."],
  "ta-IN": ["meenakshi_ta_narration", "சரி… நான் வந்து… யோசிச்சு சொல்றேன்."], "te-IN": ["kavitha_te_conversation", "సరే… నేను… ఆలోచించి చెప్తాను."], "kn-IN": ["chaitra_kn_conversation", "ಸರಿ… ನಾನು… ಯೋಚಿಸಿ ಹೇಳ್ತೀನಿ."],
  "ml-IN": ["nimisha_ml_companion", "ശരി… ഞാൻ… ആലോചിച്ചിട്ട് പറയാം."], "bn-IN": ["v3:ritu", "আচ্ছা… আমি না… একটু ভেবে জানাব।"], "mr-IN": ["neha_mr_narration", "बरं… मी ना… विचार करून सांगते."],
  "gu-IN": ["pooja_gu_conversational", "સારું… હું ને… વિચારીને કહું."], "pa-IN": ["v3:simran", "ਅੱਛਾ… ਮੈਂ ਨਾ… ਸੋਚ ਕੇ ਦੱਸਦੀ ਹਾਂ।"], "od-IN": ["rashmita_or_companion", "ଆଚ୍ଛା… ମୁଁ ନା… ଭାବି କରି କହିବି।"],
};
const dir = new URL("../public/voice/listen/", import.meta.url);
fs.mkdirSync(dir, { recursive: true });
const s = sarvam();
for (const [lang, [voice, text]] of Object.entries(SAID)) {
  const v3 = voice.startsWith("v3:");
  const wav = await s.speak(text, { speaker: voice.replace("v3:", ""), model: v3 ? "bulbul:v3" : "bulbul:v4-flash", lang, codec: "wav", rate: 16000, pace: 0.92 });
  fs.writeFileSync(new URL(lang + ".wav", dir), wav);
  console.log(lang, (wav.length / 32000).toFixed(1) + " s");
}
console.log(`₹${bill.rupees.toFixed(2)}`);
