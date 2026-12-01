"use strict";

const Pricing = (() => {
  const density = x => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);

  function cdf(x) {
    // Normal CDF polynomial approximation. Use symmetry on the lower tail.
    if (x === 0) return 0.5;
    const t = 1 / (1 + 0.2316419 * Math.abs(x));
    const tail = density(x) * t * (0.319381530 + t * (-0.356563782
      + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return x < 0 ? tail : 1 - tail;
  }

  function payoff(level, strike, type) {
    return Math.max(0, type === "call" ? level - strike : strike - level);
  }

  function expiryOutcome(settlement, strike, type, paidPremium) {
    const gross = payoff(settlement, strike, type);
    return {
      gross,
      net: gross - paidPremium,
      breakEven: type === "call" ? strike + paidPremium : strike - paidPremium,
    };
  }

  function price({ spot, strike, time, rate, dividend, logVol, normalVol, type }) {
    const sign = type === "call" ? 1 : -1;
    const forward = spot * Math.exp((rate - dividend) * time);
    const discount = Math.exp(-rate * time);
    const intrinsic = payoff(forward, strike, type);
    const logWidth = logVol * Math.sqrt(time);
    const normalWidth = normalVol * Math.sqrt(time);

    let lognormal = null;
    let blackTerms = null;
    if (spot > 0 && forward > 0 && strike > 0) {
      if (logWidth === 0) {
        lognormal = discount * intrinsic;
      } else {
        const d1 = (Math.log(forward) - Math.log(strike)) / logWidth + logWidth / 2;
        const d2 = d1 - logWidth;
        const forwardTerm = forward * cdf(sign * d1);
        const strikeTerm = strike * cdf(sign * d2);
        blackTerms = { d1, d2, forwardTerm, strikeTerm };
        lognormal = discount * Math.max(intrinsic, sign * (forwardTerm - strikeTerm));
      }
    }

    let normal = discount * intrinsic;
    let normalTerms = null;
    if (normalWidth > 0) {
      const moneyness = sign * (forward - strike);
      const z = moneyness / normalWidth;
      const directionalTerm = moneyness * cdf(z);
      const volatilityTerm = normalWidth * density(z);
      normalTerms = { z, normalWidth, directionalTerm, volatilityTerm };
      normal = discount * Math.max(intrinsic, directionalTerm + volatilityTerm);
    }
    // With F = S·exp((r−q)T), the spot and forward formulas are algebraically equivalent.
    return { forward, discount, blackScholes: lognormal, black76: lognormal, bachelier: normal, blackTerms, normalTerms };
  }

  return { price, payoff, expiryOutcome };
})();

if (typeof module !== "undefined" && module.exports) module.exports = Pricing;
