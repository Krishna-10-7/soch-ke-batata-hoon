// Both the walkthrough and coaching use the same recorded choices and game rules as normal play.
import { LATCH, ROUNDS, START_MONEY, summary } from "./door.js";

export function guidedChoices(round, choices) {
  if (round === "trap") return choices;
  const kind = round === "pitch" ? "later" : "firm";
  const choice = choices.find((c) => c.verdict.kind === kind);
  return choice ? [choice] : choices;
}

export function lesson(game, seller, focus = summary(game).worst) {
  const held = game.turns.filter((turn) => turn.door === "shut").length;
  if (!focus) {
    return { held, advice: game.turns.some((turn) => turn.kind === "rude") ? "gentle" : "steady" };
  }
  const advice = focus.round === "trap" ? "trap"
    : ["later", "excuse", "curious", "yes"].includes(focus.kind) ? focus.kind : "clear";
  // A generated follow-up can change the meaning of a recorded answer.
  const alternative = seller.lines[focus.round].text === focus.sellerSaid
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
