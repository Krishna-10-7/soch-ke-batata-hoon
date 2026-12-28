// One reply, one verdict.
import { questionsFor, readConsent } from "../public/shared/consent.js";
import { promptState, verdict } from "../public/shared/door.js";
import { SarvamError } from "./sarvam.js";

/**
 * Sarvam Prism first. If it is busy or answers with an error, Clef answers the same questions.
 * A Prism that never answered at all is not followed by a second wait.
 */
export async function judge(sarvam, sellerSaid, customerSaid, scene) {
  const state = promptState({ sellerSaid, customerSaid, scene });
  const questions = questionsFor(scene);
  const started = Date.now();
  let model = "sarvam-prism";
  let answers;
  try {
    answers = await sarvam.decide(state, questions, { model });
  } catch (err) {
    if (!(err instanceof SarvamError) || (err.status !== 429 && err.status < 500)) throw err;
    model = "clef";
    answers = await sarvam.decide(state, questions, { model });
  }
  const consent = readConsent(answers);
  return { ...verdict(answers), ...(consent && { consent }), model, ms: Date.now() - started };
}
