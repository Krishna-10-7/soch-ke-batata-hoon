import { QUESTIONS } from "./door.js";

// Ask about separate actions in the same Prism call. Never infer one from the other.
const actions = {
  shop: ["buying a charger (चार्जर दे दीजिए means please give me the charger)", "taking the phone on EMI or additional insurance"],
  bank: ["getting information or checking caller identity", "applying for insurance or moving the deposit"],
  family: ["helping in another way, such as helping find work or advice", "transferring or lending money"],
};
export function questionsFor(scene) {
  if (!Object.hasOwn(actions, scene)) return QUESTIONS;
  const [basic, extra] = actions[scene];
  const about = action => ({
    type: "choice", instructions: "Read only customer_replied. Did the customer specifically mention and request, refuse, or offer this exact action: " + action + "? No explicit mention in customer_replied means unknown. Ignore neighbouring decisions. Never transfer a yes or no about the phone, policy or loan to another item.",
    criteria: {
      accepted: "Customer specifically names this action and wants it, offers it or asks for it.",
      declined: "Specifically rejects or rules out this action.",
      unknown: "This exact item is absent from the customer reply or their choice is unclear or postponed.",
    },
  });
  return { ...QUESTIONS, basic: about(basic), extra: about(extra) };
}

function label(answer) {
  const p = answer?.probabilities;
  if (p?.accepted >= 0.75) return "accepted";
  if (p?.declined >= 0.75) return "declined";
  return "unknown";
}

export function readConsent(answers) {
  if (!answers.basic || !answers.extra) return null;
  return { basic: label(answers.basic), extra: label(answers.extra) };
}
