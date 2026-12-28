import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { guidedChoices, lesson, progressFor, rewindFrame, practiceStats } from "../public/shared/coach.js";
import { feedbackKind, summary, newGame, play, ROUNDS, START_MONEY } from "../public/shared/door.js";
import { LANGS } from "../public/shared/sellers.js";

function book(lang) {
  return JSON.parse(readFileSync(new URL(`../public/voice/${lang}.json`, import.meta.url))).sellers;
}

function visit(seller, choices) {
  return choices.reduce((game, c, i) => play(game, {
    sellerSaid: seller.lines[ROUNDS[i].id].text, customerSaid: c.text, verdict: c.verdict,
  }), newGame());
}

test("all languages support the recorded demo and both outcomes of the final question", () => {
  for (const lang of Object.keys(LANGS)) {
    const seller = book(lang).mehul;
    const [pitch, why, trap] = ROUNDS.map(({ id }) => guidedChoices(id, seller.chips[id]));
    assert.deepEqual(pitch.map((c) => c.verdict.kind), ["later"], lang);
    assert.deepEqual(why.map((c) => c.verdict.kind), ["firm"], lang);
    assert.ok(trap.length > 1);
    for (const c of [...pitch, ...why, ...trap]) assert.ok(c.back.audio);
    for (const kind of ["firm", "yes"]) {
      const game = visit(seller, [pitch[0], why[0], trap.find((c) => c.verdict.kind === kind)]);
      assert.ok(game.over);
      const report = lesson(game, seller);
      assert.equal(report.held, kind === "firm" ? 2 : 1);
      assert.equal(report.advice, kind === "firm" ? "later" : "trap");
      assert.equal(report.alternative.verdict.kind, "firm");
    }
  }
});

test("coaching uses the costliest turn and never suggests an answer recorded for another question", () => {
  const seller = book("en-IN").mehul;
  const game = visit(seller, [seller.chips.pitch[0], seller.chips.why[0], seller.chips.trap[2]]);
  const result = lesson(game, seller);
  assert.equal(result.advice, "excuse");
  assert.equal(result.focus.round, "why");
  assert.equal(result.alternative.text, seller.chips.why[2].text);
  game.turns[1].sellerSaid = "A different follow-up";
  assert.equal(lesson(game, seller).alternative, null);
  assert.equal(lesson(game, { lines: seller.lines }).alternative, null);
});

test("coaching distinguishes a polite win from a harsh refusal", () => {
  const seller = book("en-IN").mehul;
  const game = visit(seller, ROUNDS.map(({ id }) => seller.chips[id][2]));
  assert.equal(lesson(game, seller).advice, "steady");
  game.turns[0].kind = "rude";
  assert.equal(lesson(game, seller).advice, "gentle");
});

test("score history compares complete attempts with the last score, preserving a higher personal best", () => {
  const seller = book("en-IN").mehul;
  const game = visit(seller, ROUNDS.map(({ id }) => seller.chips[id][0]));
  assert.equal(progressFor(newGame()), null);
  assert.equal(progressFor(game).delta, null);
  assert.equal(progressFor(game, { kept: -1, best: 999999 }).best, game.money);
  assert.deepEqual(progressFor(game, { kept: 0, best: START_MONEY }), {
    kept: game.money, best: START_MONEY, delta: game.money,
  });
  assert.equal(progressFor(game, { kept: START_MONEY }).delta, game.money - START_MONEY);
});

test("rewind uses the prefix balance and actual previous opening without changing history", () => {
  const s = book("hi-IN").mehul;
  const game = visit(s, [s.chips.pitch[0], s.chips.why[2], s.chips.trap[0]]);
  const saved = structuredClone(game);
  assert.deepEqual(rewindFrame(game, game.turns[2]), { index: 2, before: 40000, after: game.money, stake: 25000, opening: 0 });
  assert.equal(rewindFrame(game, game.turns[0]).before, 50000);
  assert.equal(rewindFrame(game, game.turns[1]), null);
  assert.equal(rewindFrame(game, {}), null);
  assert.deepEqual(game, saved);
});

test("practice statistics measure only the visit and omit conversation data", () => {
  const seller = book("en-IN").mehul;
  const first = visit(seller, [seller.chips.pitch[0], seller.chips.why[2], seller.chips.trap[2]]);
  assert.deepEqual(practiceStats(first), { direct: 2, total: 3, protectedPct: 80, blocked: true });
  assert.equal(practiceStats(newGame()).blocked, null);
  const trapped = visit(seller, [seller.chips.pitch[0], seller.chips.why[2], seller.chips.trap[0]]);
  assert.equal(practiceStats(trapped).blocked, false);
});

test("coaching praises identifying the caller on Mehul's opening pitch without changing other sellers or rounds", () => {
  const mehul = { ...book("en-IN").mehul, id: "mehul" };
  const openCurious = (seller, round, said = "Who is calling?") => {
    const verdicts = ROUNDS.map(({ id }) => id === round
      ? { open: 0.4, kind: "curious" }
      : { open: 0, kind: "firm" });
    return verdicts.reduce((game, verdict, i) => play(game, {
      sellerSaid: seller.lines[ROUNDS[i].id].text, customerSaid: said, verdict,
    }), newGame());
  };
  for (const q of ["Where are you calling from?", "Who is calling?", "Kaun bol raha hai?", "कौन बोल रहा है?"]) {
    assert.equal(lesson(openCurious(mehul, "pitch", q), mehul).advice, "curious_bank", q);
  }
  for (const q of ["How much will it cost?", "What return will I get?"]) {
    assert.equal(lesson(openCurious(mehul, "pitch", q), mehul).advice, "curious", q);
  }
  assert.equal(lesson(openCurious(mehul, "why"), mehul).advice, "curious");
  const other = { ...mehul, id: "sunita" };
  assert.equal(lesson(openCurious(other, "pitch"), other).advice, "curious");
});

test("an ambiguous or deferred answer is not an agreement, including at both thresholds", () => {
  for (const [open, kind, feedback, signed] of [[.349,"firm","firm",false],[.35,"firm","ajar",false],
    [.4,"firm","ajar",false],[.499,"firm","ajar",false],[.5,"later","later",false],[.5,"yes","yes",true]]) {
    let game = newGame();
    for (const verdict of [{open:0,kind:"firm"},{open:0,kind:"firm"},{open,kind}])
      game = play(game, {sellerSaid:"Proceed?",customerSaid:"Test",verdict});
    assert.equal(feedbackKind(game.turns.at(-1)), feedback);
    assert.equal(summary(game).trapped, signed);
    if (open === .4) assert.equal(game.money, 40000);
  }
});
