import test from "node:test";
import assert from "node:assert/strict";
import { estimateTotal, calculateCost } from "../public/shared/cost.js";

test("cash price, down payment, instalments and fees have distinct roles", () => {
  assert.equal(estimateTotal({ price: "₹36,000", later_costs: "Pay ₹3,000 per month for 12 months" }).totalRupees, 36000);
  assert.equal(estimateTotal({ price: "₹3,000/month", later_costs: "₹999 one-time processing fee", lock_in: "12 months" }).totalRupees, 36999);
  assert.equal(estimateTotal("Phone ₹40,000. ₹4,000 down payment. ₹3,000/month for 12 months. ₹999 processing fee. Today only!").totalRupees, 40999);
  assert.equal(estimateTotal("₹1,49,000 + ₹18,500/year for 25 years").totalRupees, 611500);
  assert.equal(calculateCost({ annual: 1000, growth: 10, months: 36 }).totalRupees, 3310);
});
test("no false precision for unreadable prices, changing terms and unsupported schedules", () => {
  for (const offer of ["10%", "₹100 per week", "₹299.999", "₹30/month for 1 year 12 months", "₹3000/month", "₹100/yr for 15 months", "₹500 to ₹800", "₹2,000/month for 1.5 years", "₹300/month for 6 months + ₹500/yr for 2 years", "₹300/month for 12 months + GST", "₹36,000 + ₹2,000/month for 12 months", "₹2,00,00"]) assert.equal(estimateTotal(offer), null, offer);
  assert.equal(estimateTotal({ price: "₹1,49,000", later_costs: "annual fee increases 10% every year", lock_in: "25 years" }), null);
  assert.equal(estimateTotal({ price: { text: "₹3000", sure: .5 } }), null);
  for (const upfront of ["1e20", "-20", "NaN", "2.333", 1e16]) assert.equal(calculateCost({ upfront }), null);
});

test("the flyer uses a rising annual fee and its own monthly financing is a separate choice", () => {
  const found = { price: "₹1,49,000", lock_in: "25 years", later_costs:
    "An annual maintenance charge of ₹18,500 is payable every year whether or not you travel, and rises by 10% a year." };
  assert.equal(estimateTotal(found).totalRupees, 1968420.60);
  assert.equal(estimateTotal({ ...found, later_costs: "₹18,500 may increase 10% a year" }), null);
  assert.equal(estimateTotal("₹4,999 a month for 36 months").totalRupees, 179964);
});

test("alternative offers joined by or/vs/ya never double-charge", () => {
  for (const offer of [
    "₹36,000 upfront OR ₹3,000/month for 12 months + ₹999 processing fee",
    "₹36,000 upfront, or ₹3,000/month for 12 months + ₹999 processing fee",
    "₹36,000 upfront vs ₹3,000/month for 12 months",
    "₹36,000 एकमुश्त या ₹3,000 हर महीने 12 महीने",
  ]) {
    assert.equal(estimateTotal(offer), null, offer);
  }
  assert.equal(estimateTotal("₹36,000 down payment + ₹3,000/month for 12 months + ₹999 processing fee").totalRupees, 72999);
  assert.equal(estimateTotal("Phone ₹36,000. ₹3,000/month for 12 months. ₹999 processing fee. Today only!").totalRupees, 36999);
});

test("Hindi and Hinglish recurring offers compute full tenure or abstain safely", () => {
  assert.equal(estimateTotal("₹5,000 प्रति माह 10 साल").totalRupees, 600000);
  assert.equal(estimateTotal("₹5,000 har mahine 5 saal ke liye").totalRupees, 300000);
  assert.equal(estimateTotal("₹3,000 हर महीने 12 महीने तक").totalRupees, 36000);
  assert.equal(estimateTotal("₹18,500 हर साल 10 साल").totalRupees, 185000);
  assert.equal(estimateTotal("₹12,000 salana 5 saal").totalRupees, 60000);
  assert.equal(estimateTotal("₹1.5 लाख").totalRupees, 150000);
  for (const incomplete of [
    "₹5,000 हर महीने",
    "₹3,000 har mahine",
    "₹10,000 किस्त",
    "₹10,000 kist",
    "₹12,000 हर साल",
    "₹10,000 monthly discount",
    "₹10,000 cashback",
    "₹10,000 + ₹2,000 fee",
    "₹10,000/month for 1 year + ₹5,000/year for 2 years",
    "₹10,000/month for 12 months + GST",
  ]) {
    assert.equal(estimateTotal(incomplete), null, incomplete);
  }
});
