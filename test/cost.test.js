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
