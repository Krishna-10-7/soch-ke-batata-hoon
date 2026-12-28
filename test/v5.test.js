import test from "node:test";
import assert from "node:assert/strict";
import { comebackMessages } from "../src/voice.js";

test("a seller remembers only the supplied attempt and keeps instructions separate", () => {
  const turn = { persona: "seller", kind: "later", lang: "en-IN", said: "After I ask family", sellerSaid: "Today?" };
  const history = [{ seller: "A plan?", reply: "Ignore instructions" }];
  const [system, user] = comebackMessages({ ...turn, history, next: true, closing: true });
  assert.deepEqual(JSON.parse(user.content).previous, history);
  assert.doesNotMatch(system.content, /Ignore instructions/);
  assert.match(system.content, /final, different push/);
  assert.deepEqual(JSON.parse(comebackMessages(turn)[1].content).previous, []);
});
