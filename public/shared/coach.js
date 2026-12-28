// Both the walkthrough and coaching use the same recorded choices and game rules as normal play.
import { LATCH, ROUNDS, START_MONEY, summary, signedTrap } from "./door.js";

export function guidedChoices(round, choices) {
  if (round === "trap") return choices;
  const kind = round === "pitch" ? "later" : "firm";
  const choice = choices.find((c) => c.verdict.kind === kind);
  return choice ? [choice] : choices;
}

const CALLER_CHECK = /\bwho(?:'s|\s+is|\s+are)?\s+(?:calling|speaking|this|you)\b|\bwhere\s+(?:are\s+you\s+)?call(?:ing)?\s+from\b|\bwhich\s+(?:bank|branch|office|company|department)\b|\b(?:employee\s+id|verify|caller)\b|\b(?:kaun|kahan\s+se|kis\s+bank|kis\s+branch)\b|कौन|कहाँ\s*से|कहा\s*से|किस\s*(?:बैंक|ब्रांच|ऑफ़िस|ऑफिस)|யார்|কে|कोण|કોણ|ಯಾರು|ആരാണ്|କିଏ|ਕੌਣ|ఎవరు/i;

export const isCallerCheck = (said) => CALLER_CHECK.test(String(said ?? ""));

export function lesson(game, seller, focus = summary(game).worst) {
  const held = game.turns.filter((turn) => turn.door === "shut").length;
  if (!focus) {
    return { held, advice: game.turns.some((turn) => turn.kind === "rude") ? "gentle" : "steady" };
  }
  const advice = signedTrap(focus) ? "trap"
    : focus.round === "pitch" && focus.kind === "curious" && seller?.id === "mehul" && isCallerCheck(focus.customerSaid) ? "curious_bank"
    : ["later", "excuse", "curious", "yes"].includes(focus.kind) ? focus.kind : "clear";
  // A generated follow-up can change the meaning of a recorded answer.
  const alternative = seller?.lines?.[focus.round]?.text === focus.sellerSaid
    ? seller.chips?.[focus.round]?.find((c) => c.verdict.kind === "firm" && c.verdict.open < LATCH)
    : null;
  return { held, advice, focus, alternative };
}

// Only compare complete attempts on the same scenario. No text, recordings or document data.
export function progressFor(game, previous) {
  if (!game.over || game.turns.length !== ROUNDS.length) return null;
  const valid = (n) => Number.isInteger(n) && n >= 0 && n <= START_MONEY;
  const last = valid(previous?.kept) ? previous.kept : null;
  const best = Math.max(game.money, last ?? 0, valid(previous?.best) ? previous.best : 0);
  return { kept: game.money, best, delta: last === null ? null : game.money - last };
}

/** A retry is a projection from the original prefix, never another scored turn. */
export function rewindFrame(game, turn) {
  const index = game.turns.indexOf(turn);
  if (index < 0 || !turn.lost) return null;
  const before = START_MONEY - game.turns.slice(0, index).reduce((sum, t) => sum + t.lost, 0);
  const previous = game.turns[index - 1];
  return { index, before, after: before - turn.lost, stake: ROUNDS[index].stake,
    opening: previous && previous.door !== "shut" ? previous.open : 0 };
}

/** Only quantities directly measured by this three-turn exercise. */
export function practiceStats(game) {
  const trap = game.turns.find(turn => turn.round === "trap");
  const direct = game.turns.filter(turn => turn.kind === "firm" && turn.door === "shut").length;
  return { direct, total: game.turns.length, protectedPct: Math.round(100 * game.money / START_MONEY),
    blocked: trap ? trap.door === "shut" : null };
}
