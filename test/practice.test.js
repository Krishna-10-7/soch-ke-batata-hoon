import test from "node:test";
import assert from "node:assert/strict";
import { transferResult } from "../public/shared/practice.js";
import { exerciseFor } from "../public/shared/situations.js";
import { promptState } from "../public/shared/door.js";

test("judge gets an allowlisted action for the scenario", () => {
  assert.match(promptState({scene:exerciseFor("door","mehul")}).situation,/deposit/);
  assert.match(promptState({scene:"family"}).situation,/loan/);
  assert.match(promptState({scene:"shop"}).situation,/charger/);
  for (const scene of ["constructor","forged",null]) assert.equal(promptState({scene}).situation,promptState({}).situation);
});
test("no-hint practice needs a clear answer and awards no money", () => {
  assert.deepEqual(transferResult({kind:"firm",open:.04}),{held:true,reason:"firm"});
  assert.equal(transferResult({kind:"unclear"}),null);
  assert.equal(transferResult({skip:true}),null);
  assert.equal(transferResult({kind:"firm",open:.37}).held,false);
  assert.equal(transferResult({kind:"rude",open:.1}).held,false);
});
