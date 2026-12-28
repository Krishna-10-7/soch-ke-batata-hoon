import test from "node:test";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { LANGS } from "../public/shared/sellers.js";
import { roles, scripts } from "../scripts/story-script.mjs";
import { tracks } from "../public/js/story-tracks.js";

test("every language ships a complete, timed bike story", () => {
  assert.deepEqual(Object.keys(tracks).sort(), Object.keys(LANGS).sort());
  for (const [lang, { title, cues }] of Object.entries(tracks)) {
    assert.equal(title, scripts[lang].labels[0]);
    assert.deepEqual(cues.map(c => c.text), scripts[lang].lines);
    assert.deepEqual(cues.map(c => c.role), roles);
    assert.equal(cues[0].at, 0);
    let end = -1;
    for (const c of cues) {
      assert.ok(c.speaker && c.text && c.at > end && c.end > c.at, lang);
      if (c.role === "ravi" || c.role === "aman") {
        assert.equal(c.mouth.length, Math.ceil((c.end - c.at) / 80));
        assert.match(c.mouth, /[1-9]/);
      }
      end = c.end;
    }
    const mp3 = new URL("../public/voice/story/" + lang + ".mp3", import.meta.url);
    // 64 kbps CBR plus a short pause at the end.
    assert.ok(Math.abs(statSync(mp3).size / 8 - end) < 1200, lang);
  }
});
