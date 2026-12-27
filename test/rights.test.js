import assert from "node:assert/strict";
import test from "node:test";
import { coolingOffIcs, draftFor, rightsFor } from "../public/shared/rights.js";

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

test("coolingOffIcs builds a valid RFC 5545 reminder from scanned refund terms", () => {
  const now = new Date("2026-12-27T08:00:00Z");
  const ics = coolingOffIcs("pinky", {
    what: { text: "Holiday Club Gold" },
    seller: { text: "Goa Forever Club" },
    price: { text: "₹1,49,000" },
    refund: { text: "Cancel within 10 days" },
  }, { now });
  assert.equal(ics.days, 10);
  assert.equal(ics.deadline, "2027-01-06");
  assert.match(ics.content, /BEGIN:VCALENDAR/);
  assert.match(ics.content, /BEGIN:VEVENT/);
  assert.match(ics.content, /DTSTART;VALUE=DATE:20270104/);
  assert.match(ics.content, /Holiday Club Gold/);
  assert.match(ics.content, /Cancel within 10 days/);
  assert.match(ics.content, /END:VCALENDAR/);
  assert.equal(coolingOffIcs("mehul", null, { now }).days, 30);
});
