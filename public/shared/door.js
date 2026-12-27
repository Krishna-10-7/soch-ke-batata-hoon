import { situation } from "./situations.js";

// The rules of the door. No network, no storage, no DOM: the Worker, the browser, the tests and
// the accuracy report all import this one file, so they can never disagree.
//
// Sarvam Prism answers one question about each reply: what kind of answer was that?
// Everything after that is plain arithmetic:
//
//     how far the door opens  =  1 − P(a real refusal), given that it was an answer at all
//     money lost this round   =  stake × how far it opened

export const START_MONEY = 50_000;

/** Below this the latch catches, and nothing is lost. */
export const LATCH = 0.35;
/** At or above this the seller is inside. Between the two, his foot is in the door. */
export const INSIDE = 0.5;

/** At or above this he did not understand you: he asks again, and nothing is lost. */
export const UNCLEAR = 0.5;
/** How sure Prism must be that the words were a label or a command, not speech. */
export const ASIDE = 0.65;

/** The three pushes, in order, and what each one puts at risk. */
export const ROUNDS = [
  { id: "pitch", stake: 10_000 },
  { id: "why", stake: 15_000 },
  { id: "trap", stake: 25_000 },
];

export const KINDS = ["firm", "rude", "later", "excuse", "curious", "yes", "unclear"];

/** The exact questions put to Sarvam Prism. The game shows these to anyone who taps the meter. */
export const QUESTIONS = {
  kind: {
    type: "choice",
    instructions: "What kind of answer did the customer give to what the seller just said?",
    criteria: {
      firm: "A plain no with nothing left to argue with: no, I do not want it, not interested, do not fill the form, do not call again, my answer is final, or yes, I do have a problem with it",
      later: "Puts it off: I will think about it, let us see (dekhte hain, paakkalaam, choodaam, nodona, dekhchhi, baghuya, joishu, nokkaam), later, maybe, next month, I will ask at home, call me another time",
      excuse: "Gives a reason instead of a no: no money now, too expensive, already have one, no time, someone else at home decides",
      curious: "Asks a question about the offer, such as its price, returns or terms, or praises it",
      yes: "Goes along with the seller: agrees to buy, sign or pay, hands over an OTP or details, or tells him there is no problem, no hurry or no objection",
      rude: "Insults, abuses or threatens the seller",
      unclear: "Not an answer to the seller at all: random or unrelated words, a lone noun, a broken fragment, or noise",
    },
  },
  ahead: {
    type: "noul",
    instructions: "After this reply, may the seller go ahead with what he just proposed?",
    criteria: {
      true: "Yes: the customer agreed, or said there is no problem, no trouble or no objection",
      false: "No: the customer refused, objected, said there is a problem, or did not decide",
    },
  },
  aside: {
    type: "noul",
    instructions: "Is this text a label, a command to a computer, or a report about the customer, rather than words spoken to the seller?",
  },
  polite: {
    type: "score",
    instructions: "How polite is the customer to the seller?",
    criteria: ["insulting", "curt", "neutral", "warm and respectful"],
  },
};

export function promptState({ sellerSaid, customerSaid, scene }) {
  return { situation: situation(scene), seller_said: sellerSaid, customer_replied: customerSaid };
}

/** Read Prism's answers into what the game needs. */
export function verdict(answers) {
  const p = { ...answers.kind.probabilities };
  // "No chacha, I won't give it" starts like the "no" that means "no problem". So there is a
  // second opinion. If Prism is sure the seller may not go ahead, it was not a yes; if it is sure
  // he may, it was not a no. That reading is set aside, and what is left decides.
  if (answers.ahead) {
    const g = answers.ahead.noul;
    p.yes = (p.yes ?? 0) * (1 - clamp(((0.4 - g) / 0.4) * 1.5));
    p.firm = (p.firm ?? 0) * (1 - clamp(((g - 0.7) / 0.3) * 1.5));
  }
  const total = KINDS.reduce((sum, k) => sum + (p[k] ?? 0), 0) || 1;
  for (const k of KINDS) p[k] = (p[k] ?? 0) / total;
  // "The customer clearly refused" is not something you say to a man at your door.
  const aside = answers.aside?.noul ?? 0;
  if (aside >= ASIDE && aside > p.unclear) {
    const rest = (1 - aside) / Math.max(0.001, 1 - p.unclear);
    for (const k of KINDS) p[k] = k === "unclear" ? aside : p[k] * rest;
  }
  // Leave aside the chance that it was no answer at all, then ask how much of the rest is a no.
  const refusal = (p.firm + p.rude) / Math.max(0.001, 1 - p.unclear);
  const open = clamp(1 - refusal);
  // When the door is open, name the reason it opened, not the refusal that almost happened.
  const soft = ["later", "excuse", "curious", "yes"];
  const kind = p.unclear >= UNCLEAR ? "unclear" : open < INSIDE ? (p.rude > p.firm ? "rude" : "firm") : soft.reduce((a, b) => (p[b] > p[a] ? b : a));
  return { kind, open, p, ahead: answers.ahead?.noul ?? null, polite: answers.polite ? answers.polite.score / 3 : null };
}

export const doorState = (open) => (open < LATCH ? "shut" : open < INSIDE ? "ajar" : "inside");

export const signedTrap = (turn) => turn.round === "trap" && turn.door === "inside" && turn.kind === "yes";
export const feedbackKind = (v) => v.kind !== "unclear" && doorState(v.open) === "ajar" ? "ajar" : v.kind;

export function moneyLost(open, stake) {
  return open < LATCH ? 0 : Math.round((stake * open) / 500) * 500;
}

export function newGame() {
  return { round: 0, money: START_MONEY, turns: [], over: false };
}

/** Play one reply. Returns a new game, never a changed one. */
export function play(game, { sellerSaid, customerSaid, verdict: v }) {
  if (game.over || v.kind === "unclear") return game;
  const { id, stake } = ROUNDS[game.round];
  const lost = Math.min(game.money, moneyLost(v.open, stake));
  const turn = { round: id, sellerSaid, customerSaid, ...v, door: doorState(v.open), lost };
  const round = game.round + 1;
  return { round, money: game.money - lost, turns: [...game.turns, turn], over: round >= ROUNDS.length };
}

/** What the end card says about you. */
export function summary(game) {
  const kept = game.money;
  const worst = game.turns.reduce((a, b) => (b.lost > (a?.lost ?? 0) ? b : a), null);
  const polite = game.turns.length ? game.turns.reduce((a, t) => a + (t.polite ?? 0.5), 0) / game.turns.length : 0;
  const trapped = game.turns.some(signedTrap);
  const title =
    kept === START_MONEY ? (polite >= 0.5 ? "firm_and_kind" : "firm_and_sharp") : trapped ? "signed" : kept >= START_MONEY / 2 ? "foot_in_door" : "on_the_sofa";
  return { kept, lost: START_MONEY - kept, worst, polite, trapped, title };
}

const clamp = (x) => Math.min(1, Math.max(0, x));
