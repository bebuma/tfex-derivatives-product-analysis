# SET50 derivatives product analysis

<!--
# Change Log
- 2026-12-01: Added a guided European option pricing lab with SET50 and signed-spread examples, live model calculations, and an expiry payoff exercise.
- 2026-11-30: Added the simulated SET50 futures and options case study.
-->

What would I check if options accounted for a smaller share of monthly trading but a larger share of open positions at month-end?

I built this independent case study around SET50 Index Futures and Options. All figures are simulated. The workbook uses the same two measures that TFEX publishes in its monthly reports. [TFEX monthly reports](https://www.tfex.co.th/en/market-data/historical-data/monthly-market-report)

![Chart of simulated options shares. Trading volume share falls in October, while open interest share rises.](analysis-preview.png)

## Option pricing lab

Open [`pricer/index.html`](pricer/index.html) directly in a browser after cloning or downloading the repository. The lab runs offline with no dependencies. Choose a European call or put and change the strike, expiry, rates, or volatility. Open the calculation panel to see the inputs substituted into the pricing formulas. In the expiry exercise, try settlement levels below, at, and above the strike to see the buyer’s gross payoff, premium paid, net P&L, and break-even level. The SET50 preset shows premiums in index points and THB per contract. [TFEX option specifications](https://www.tfex.co.th/en/products/equity/set50-index-options/contract-specification)

Black–Scholes and Black–76 agree in the lab because they use the same implied forward and lognormal volatility. Switch to **Negative spread** and try zero, negative, and positive levels or strikes. Bachelier uses volatility in points per square root of a year and can handle signed inputs. The spread is a separate teaching example. Both scenarios use illustrative inputs and no live quotes. [Model reference](https://arxiv.org/abs/2104.08686)

## What the example shows

From September to October, options fell from **8.3% to 6.7%** of combined futures and options trading volume. Their share of combined month-end open interest rose from **23.3% to 24.2%**. Fewer options contracts traded during October, even as more were outstanding at the end of the month.

I would start by checking bid–ask spreads and quoted depth by strike and expiry. I would then look at activity by investor type and compare several expiry cycles. Those checks would help decide whether to focus on liquidity, investor education, or contract design. Contract counts describe activity and outstanding positions. Estimating notional exposure or counting unique investors would require separate data.

## Open the analysis

- [Excel workbook](set50-derivatives-analysis.xlsx) contains six months of simulated counts and a chart linked to the calculation cells. Change the blue input cells to test another scenario.
- [One-slide brief](set50-derivatives-brief.pptx) summarizes the result and the checks I would run before recommending a product change.

For each measure, the workbook divides the options count by the combined options and futures count for the same month. Volume covers the month. Open interest is measured at month-end and is never summed across months. An incomplete observation or zero combined count leaves the corresponding share blank.
