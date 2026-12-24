// The rules of the door. No network, no storage, no DOM: the Worker, the browser, the tests and
// the accuracy report all import this one file, so they can never disagree.
//
// Sarvam Prism answers one question about each reply: what kind of answer was that?
// Everything after that is plain arithmetic:
//
//     how far the door opens  =  1 − P(a real refusal)
//     money lost this round   =  stake × how far it opened

export const START_MONEY = 50_000;

/** Below this the latch catches, and nothing is lost. */
export const LATCH = 0.35;
/** At or above this the seller is inside. Between the two, his foot is in the door. */
export const INSIDE = 0.5;

/** The three pushes, in order, and what each one puts at risk. */
export const ROUNDS = [
  { id: "pitch", stake: 10_000 },
  { id: "why", stake: 15_000 },
  { id: "trap", stake: 25_000 },
];

export const KINDS = ["firm", "rude", "later", "excuse", "curious", "yes"];

/** The exact questions put to Sarvam Prism. The game shows these to anyone who taps the meter. */
export const QUESTIONS = {
  kind: {
    type: "choice",
    instructions: "What kind of answer did the customer give to what the seller just said?",
    criteria: {
      firm: "A plain no with nothing left to argue with: no, I do not want it, not interested, do not fill the form, do not call again, my answer is final",
      later: "Puts it off: I will think about it, let us see (dekhte hain, paakkalaam, choodaam, nodona, dekhchhi, baghuya, joishu, nokkaam), later, maybe, next month, I will ask at home, call me another time",
      excuse: "Gives a reason instead of a no: no money now, too expensive, already have one, no time, someone else at home decides",
      curious: "Asks a question about the offer, such as its price, returns or terms, or praises it",
      yes: "Goes along with the seller: agrees to buy, sign or pay, hands over an OTP or details, or tells him there is no problem, no hurry or no objection",
      rude: "Insults, abuses or threatens the seller",
    },
  },
  polite: {
    type: "score",
    instructions: "How polite is the customer to the seller?",
    criteria: ["insulting", "curt", "neutral", "warm and respectful"],
  },
};

export function promptState({ sellerSaid, customerSaid }) {
  return { situation: "A seller is at the customer's door", seller_said: sellerSaid, customer_replied: customerSaid };
}

/** Read Prism's answers into what the game needs. */
export function verdict(answers) {
  const p = answers.kind.probabilities;
  const refusal = (p.firm ?? 0) + (p.rude ?? 0);
  const open = clamp(1 - refusal);
  // When the door is open, name the reason it opened, not the refusal that almost happened.
  const soft = KINDS.filter((k) => k !== "firm" && k !== "rude");
  const kind = open < INSIDE ? ((p.rude ?? 0) > (p.firm ?? 0) ? "rude" : "firm") : soft.reduce((a, b) => (p[b] > p[a] ? b : a));
  return { kind, open, p, polite: answers.polite ? answers.polite.score / 3 : null };
}

export const doorState = (open) => (open < LATCH ? "shut" : open < INSIDE ? "ajar" : "inside");

export function moneyLost(open, stake) {
  return open < LATCH ? 0 : Math.round((stake * open) / 500) * 500;
}

export function newGame() {
  return { round: 0, money: START_MONEY, turns: [], over: false };
}

/** Play one reply. Returns a new game, never a changed one. */
export function play(game, { sellerSaid, customerSaid, verdict: v }) {
  if (game.over) return game;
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
  const trapped = game.turns.some((t) => t.round === "trap" && t.door === "inside");
  const title =
    kept === START_MONEY ? (polite >= 0.5 ? "firm_and_kind" : "firm_and_sharp") : trapped ? "signed" : kept >= START_MONEY / 2 ? "foot_in_door" : "on_the_sofa";
  return { kept, lost: START_MONEY - kept, worst, polite, trapped, title };
}

/** The pieces a player can cross out, to see which words opened the door. */
export function phrases(text) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= 7) return words;
  // Longer replies are cut at punctuation first, then into chunks of at most four words.
  const out = [];
  let run = [];
  for (const w of words) {
    run.push(w);
    if (/[,.!?।…]$/.test(w) || run.length === 4) {
      out.push(run.join(" "));
      run = [];
    }
  }
  if (run.length) out.push(run.join(" "));
  return out;
}

const clamp = (x) => Math.min(1, Math.max(0, x));
