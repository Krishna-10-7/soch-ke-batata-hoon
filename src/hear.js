// From a recording to words. Used by the game and by evals/spoken.mjs, so both hear the same way.
import { KEYTERMS } from "./keyterms.js";
import { seconds } from "./wav.js";

/**
 * People answer in any language, so Saaras is asked to work it out. A short, noisy "no" can land
 * in a neighbouring language, though ("नाही" and "નહીં"), or turn into a number ("থাক" came back
 * as "7."). When that happens the clip is heard once more, in the seller's language and with the
 * short words people refuse and agree with.
 *
 * Those words are never offered the first time. With them in its ear, Saaras heard "yes" in fan
 * noise and car horns: 12 of 18 clips with nobody speaking. Without them it heard nothing in all 18.
 */
export async function hearReply(sarvam, wav, sellerLang) {
  const secs = seconds(wav);
  const ask = (lang, keyterms) => sarvam.listen(wav, { mime: "audio/wav", mode: "codemix", lang, seconds: secs, keyterms });
  const first = await ask("unknown");
  const text = first.text.trim();
  if (!text || !sellerLang) return first;
  const wordless = !/\p{L}/u.test(text);
  const expected = [sellerLang, "hi-IN", "en-IN"].includes(first.lang);
  if (!wordless && (expected || (secs >= 2.5 && (first.sure ?? 1) >= 0.95))) return first;
  const again = await ask(sellerLang, KEYTERMS[sellerLang]).catch(() => first);
  return /\p{L}/u.test(again.text) ? { ...again, lang: sellerLang } : first;
}
