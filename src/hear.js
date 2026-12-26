// From a recording to words. Used by the game and by evals/spoken.mjs, so both hear the same way.
import { KEYTERMS } from "./keyterms.js";
import { seconds } from "./wav.js";

/**
 * People answer in any language, so Saaras is asked to work it out. A short, noisy "no" can land
 * in a neighbouring language, though ("नाही" and "નહીં"). If the clip is short or the guess is
 * unsure, and it points to a third language that is neither the seller's nor Hindi nor English,
 * listen once more in the seller's language.
 */
export async function hearReply(sarvam, wav, sellerLang) {
  const secs = seconds(wav);
  const ask = (lang) => sarvam.listen(wav, { mime: "audio/wav", mode: "codemix", lang, seconds: secs, keyterms: KEYTERMS[sellerLang] ?? [] });
  const first = await ask("unknown");
  const expected = !sellerLang || [sellerLang, "hi-IN", "en-IN"].includes(first.lang);
  if (expected || (secs >= 2.5 && (first.sure ?? 1) >= 0.95)) return first;
  const again = await ask(sellerLang).catch(() => first);
  return again.text.trim() ? { ...again, lang: sellerLang } : first;
}
