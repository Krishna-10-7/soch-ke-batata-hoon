import test from "node:test";
import assert from "node:assert/strict";
import { draftBook } from "../public/shared/drafts.js";

test("keep originals and edits across messages, dictation and language changes", async () => {
  const book = draftBook({ refuse: "No", cancel: "Cancel" });
  book.edit("No ₹36,000");
  assert.equal(await book.translate("hi-IN", async ({ text }) => {
    assert.equal(text, "No ₹36,000");
    return "नहीं ₹36000";
  }), "ok");
  book.edit("₹36000 नहीं");
  book.select("cancel");
  assert.equal(book.text, "Cancel");
  book.select("refuse");
  assert.equal(book.text, "₹36000 नहीं");
  await book.translate("en-IN");
  assert.equal(book.text, "No ₹36,000");
  book.edit("नहीं ₹100", "hi-IN");
  await book.translate("en-IN", ({ from }) => { assert.equal(from, "hi-IN"); return "No ₹100"; });
  assert.equal(book.text, "No ₹100");
});
test("concurrent typing, amount changes and long messages fail closed", async () => {
  const book = draftBook({ refuse: "No ₹500" });
  assert.equal(await book.translate("hi-IN", () => "₹50 नहीं"), "review");
  assert.equal(book.text, "No ₹500");
  const pending = book.translate("hi-IN", () => "₹500 नहीं");
  book.edit("New");
  assert.equal(await pending, "stale");
  assert.equal(book.text, "New");
  book.edit("x".repeat(951));
  assert.equal(await book.translate("hi-IN"), "length");
});

test("a pending batch respects edits and mode changes, retry fills only missing drafts", async () => {
  const book = draftBook({ refuse: "Polite", firm: "Firm", family: "Family", cancel: "Cancel" });
  book.begin("hi-IN");
  assert.equal(book.text, "");
  book.edit("My own reply");
  book.select("firm");
  assert.ok(book.resolve({ refuse: "नहीं", firm: "इंकार", cancel: "रद्द करें" }));
  assert.equal(book.text, "इंकार");
  assert.equal(book.origin, "live");
  assert.equal(book.lang, "hi-IN");
  book.select("family");
  assert.equal(book.origin, "fallback");
  assert.equal(book.lang, "en-IN");
  book.begin("hi-IN");
  book.resolve({ family: "परिवार", firm: "Wrong", refuse: "Wrong" });
  assert.equal(book.text, "परिवार");
  book.select("firm");
  assert.equal(book.text, "इंकार");
  book.select("refuse");
  assert.equal(book.text, "My own reply");
  assert.equal(book.origin, "edited");
});
