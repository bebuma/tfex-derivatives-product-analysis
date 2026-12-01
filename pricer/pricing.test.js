"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { price, payoff, expiryOutcome } = require("./pricing.js");
const base = { spot: 100, strike: 100, time: 1, rate: .05, dividend: 0, logVol: .2, normalVol: 20, type: "call" };
const near = (actual, expected, tolerance = 0.00005) => {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} differs from ${expected}`);
};

test("Black–Scholes reproduces the standard 100-strike benchmark", () => {
  const call = price(base);
  const put = price({ ...base, type: "put" });
  near(call.blackScholes, 10.45058357);
  near(put.blackScholes, 5.57352602);
  assert.equal(call.blackScholes, call.black76);
});

test("Bachelier accepts negative levels and strikes, and a zero forward", () => {
  const signed = { ...base, spot: -5, strike: -2, rate: 0, normalVol: 10 };
  const call = price(signed);
  const put = price({ ...signed, type: "put" });
  assert.equal(call.black76, null);
  near(call.bachelier, 2.66761242);
  near(put.bachelier, 5.66761242);
  const atm = price({ ...signed, spot: 0, strike: 0 });
  assert.equal(atm.blackScholes, null);
  near(atm.bachelier, 10 / Math.sqrt(2 * Math.PI));
  assert.equal(price({ ...base, strike: 0 }).black76, null);
});

test("Both models satisfy forward put–call parity with nonzero carry", () => {
  const input = { ...base, strike: 105, dividend: .02, time: .4, rate: -.01 };
  const call = price(input);
  const put = price({ ...input, type: "put" });
  const difference = call.discount * (call.forward - input.strike);
  near(call.black76 - put.black76, difference, 1e-10);
  near(call.bachelier - put.bachelier, difference, 1e-10);
});

test("Expiry and zero volatility return the appropriate intrinsic values", () => {
  const expired = price({ ...base, spot: 112, time: 0 });
  assert.equal(expired.black76, payoff(112, 100, "call"));
  assert.equal(expired.bachelier, 12);
  const noVol = price({ ...base, logVol: 0, normalVol: 0 });
  near(noVol.black76, 100 - 100 * Math.exp(-.05), 1e-10);
  assert.equal(noVol.bachelier, noVol.black76);
});

test("Buyer payoff, net P&L, and break-even work for calls and puts", () => {
  assert.deepEqual(expiryOutcome(100, 100, "call", 3), { gross: 0, net: -3, breakEven: 103 });
  assert.deepEqual(expiryOutcome(103, 100, "call", 3), { gross: 3, net: 0, breakEven: 103 });
  assert.deepEqual(expiryOutcome(90, 100, "put", 3), { gross: 10, net: 7, breakEven: 97 });
  assert.deepEqual(expiryOutcome(-8, -2, "put", 3), { gross: 6, net: 3, breakEven: -5 });
});

test("Displayed formula components reconcile to model premiums", () => {
  for (const type of ["call", "put"]) {
    const result = price({ ...base, type });
    const sign = type === "call" ? 1 : -1;
    const { forwardTerm, strikeTerm } = result.blackTerms;
    const { directionalTerm, volatilityTerm } = result.normalTerms;
    near(result.black76, result.discount * sign * (forwardTerm - strikeTerm));
    near(result.bachelier, result.discount * (directionalTerm + volatilityTerm));
  }
});
