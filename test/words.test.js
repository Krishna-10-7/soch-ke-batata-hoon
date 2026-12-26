// Every language has every line, with its {slots} intact, in its own script.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { EN, ENDS, SCENERY } from "../public/js/words.js";
import { FACTS } from "../public/js/facts.js";
import { LANGS, SELLERS } from "../public/shared/sellers.js";
import { REFLEX_NO, SPARE_TRAP } from "../src/voice.js";
import { KEYTERMS } from "../src/keyterms.js";

const slots = (x) => (x.match(/\{\w+\}/g) ?? []).sort();
const all = { ...EN, ...Object.fromEntries(Object.entries(FACTS).map(([k, f]) => ["fact_" + k, f.text])) };

for (const lang of Object.keys(LANGS)) {
  test(`${LANGS[lang].name}: nothing is missing`, () => {
    const sc = SCENERY[lang];
    assert.equal(sc.title.length, 2);
    assert.equal(sc.ends.length, ENDS.length);
    for (const k of ["signed", "mat", "bank", "motto", "home", "away", "chart"]) assert.ok(sc[k], k);
    assert.ok(REFLEX_NO[lang] && SPARE_TRAP[lang]?.text);
    assert.ok(KEYTERMS[lang].length >= 8 && KEYTERMS[lang].every((k) => k.length <= 64));
    assert.ok(fs.existsSync(new URL(`../public/voice/listen/${lang}.wav`, import.meta.url)), "a voice to watch it listen to");
    if (lang === "en-IN") return;
    const words = JSON.parse(fs.readFileSync(new URL(`../public/words/${lang}.json`, import.meta.url), "utf8"));
    for (const [k, en] of Object.entries(all)) {
      assert.ok(words[k], `${k} is missing`);
      assert.deepEqual(slots(words[k]), slots(en), `${k}: ${words[k]}`);
      assert.ok(!/[{}]/.test(words[k].replace(/\{\w+\}/g, "")), `${k} has a stray bracket`);
      assert.ok(LANGS[lang].script.test(words[k]) || k === "round", `${k} is not in ${LANGS[lang].name}: ${words[k]}`);
    }
  });
}

test("every seller says whether to write he or she", () => {
  assert.ok(SELLERS.every((s) => ["man", "woman"].includes(s.gender)));
});
