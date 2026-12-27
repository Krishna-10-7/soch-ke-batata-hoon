import assert from "node:assert/strict";
import test from "node:test";
import { followUpIcs, draftFor, rightsFor } from "../public/shared/rights.js";

test("every seller maps to cited consumer rights and a ready-to-copy draft", () => {
  for (const id of ["mehul", "pinky", "uncle", "chacha", "yours", "unknown"]) {
    const r = rightsFor(id);
    const d = draftFor(id);
    assert.ok(r.title && r.rule && r.say && r.helpline && r.url.startsWith("https://"));
    assert.ok(d.label && d.body.length > 40);
  }
});

test("Document AI findings are embedded in the refusal draft when available", () => {
  const d = draftFor("yours", {
    what: { text: "Holiday Club Gold" },
    seller: { text: "Goa Forever Club" },
    price: { text: "₹1,49,000" },
    lock_in: { text: "25 years" },
    refund: { text: "No refund after 10 days" },
  });
  assert.match(d.body, /Goa Forever Club/);
  assert.match(d.body, /Holiday Club Gold/);
  assert.match(d.body, /₹1,49,000/);
  assert.match(d.body, /25 years/);
  assert.match(d.body, /No refund after 10 days/);
});

test("refusals match sellers and do not assume the player purchased or used anything", () => {
  assert.match(rightsFor("mehul").say, /deposit/i);
  assert.match(rightsFor("uncle").say, /recruit/i);
  for (const id of ["mehul", "uncle", "pinky", "chacha", "yours"]) {
    assert.match(rightsFor(id).stop, /object/);
    const draft = draftFor(id, { price: "₹499" });
    assert.doesNotMatch(draft.body, /cancel|not used|refund/i);
    assert.match(draftFor(id, null, { cancel: true }).body, /refund amount, if any/);
  }
});

test("personal follow-ups use an explicit date, never guessed deadlines or private terms", () => {
  const now = new Date("2026-12-27T08:00:00Z");
  for (const bad of [null, "", "2027-02-29", "2026-12-25", "2027-12-01\nX:bad", "2027-13-01"]) {
    assert.equal(followUpIcs(bad, now), null);
  }
  const { content } = followUpIcs("2028-02-29", now);
  assert.match(content, /DTSTART;VALUE=DATE:20280229\r\nDTEND;VALUE=DATE:20280301/);
  assert.match(content, /END:VCALENDAR\r\n$/);
  assert.doesNotMatch(content, /deadline|refund|insurance/i);
});
