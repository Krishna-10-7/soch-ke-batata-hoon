import assert from "node:assert/strict";
import test from "node:test";
import { draftFor, rightsFor } from "../public/shared/rights.js";

test("every seller maps to cited consumer rights and a ready-to-copy draft", () => {
  for (const id of ["mehul", "pinky", "uncle", "chacha", "yours", "unknown"]) {
    const r = rightsFor(id);
    const d = draftFor(id);
    assert.ok(r.title && r.rule && r.say && r.helpline && r.url.startsWith("https://"));
    assert.ok(d.label && d.body.length > 40);
  }
});

test("Document AI findings are embedded in the cancellation draft when available", () => {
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
