"use strict";

const scenarios = {
  set50: { spot: 820, strike: 820, days: 90, rate: 2, dividend: 3, logVol: 20, normalVol: 164, type: "call" },
  spread: { spot: -5, strike: -2, days: 90, rate: 0, dividend: 0, logVol: 20, normalVol: 12, type: "call" },
};
let scenario = "set50";
let inputs = null;

const byId = id => document.getElementById(id);
const form = byId("inputs");
const canvas = byId("chart");
const settlement = byId("settlement");
const premiumModel = byId("premium-model");
let currentPrice = null;
const number = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const premium = new Intl.NumberFormat("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const axisNumber = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 2 });
const models = ["blackScholes", "black76", "bachelier"];
const colors = { black76: "#2755a9", bachelier: "#086c59", payoff: "#697977" };

function useScenario(key) {
  scenario = key;
  for (const [field, value] of Object.entries(scenarios[key])) form.elements[field].value = value;
  for (const button of document.querySelectorAll("[data-scenario]")) {
    button.setAttribute("aria-pressed", String(button.dataset.scenario === key));
  }
  byId("spot-label").textContent = key === "set50" ? "Index level" : "Spread level";
  byId("scenario-note").textContent = key === "set50"
    ? "Illustrative SET50 index inputs. One point is THB 200 per contract."
    : "A hypothetical spread can cross zero. The SET50 contract multiplier does not apply.";
  settlement.value = key === "set50" ? 880 : -1;
  premiumModel.value = key === "set50" ? "black76" : "bachelier";
  refresh();
}

function refresh() {
  const values = form.elements;
  const valid = Array.from(values).every(field => field.validity.valid);
  byId("input-status").hidden = valid;
  byId("input-status").textContent = valid ? "" : "Enter a valid number in each field. Days to expiry must be a whole number.";
  inputs = valid ? {
    spot: values.spot.valueAsNumber, strike: values.strike.valueAsNumber,
    time: values.days.valueAsNumber / 365, rate: values.rate.valueAsNumber / 100,
    dividend: values.dividend.valueAsNumber / 100, logVol: values.logVol.valueAsNumber / 100,
    normalVol: values.normalVol.valueAsNumber, type: values.type.value,
  } : null;
  byId("contract-right").textContent = values.type.value === "call"
    ? "A call pays the buyer when settlement is above the strike. The strike is the threshold written into the contract."
    : "A put pays the buyer when settlement is below the strike. The strike is the threshold written into the contract.";
  currentPrice = inputs ? Pricing.price(inputs) : null;
  const result = currentPrice;
  byId("forward").textContent = result ? number.format(result.forward) : "—";
  byId("discount").textContent = result ? result.discount.toFixed(5) : "—";
  for (const model of models) {
    const value = result?.[model];
    byId(model).textContent = value == null ? "—" : premium.format(value);
    const unit = scenario === "set50" && inputs?.spot > 0 && inputs?.strike > 0
      ? `pts · THB ${premium.format(value * 200)} / contract` : "points";
    byId(model + "-detail").textContent = !result ? "" : value == null ? "Requires positive level and strike" : unit;
  }
  renderCalculation(result);
  renderExpiry();
  drawChart();
}

function writeSteps(id, lines) {
  byId(id).replaceChildren(...lines.map(text => {
    const line = document.createElement("p");
    line.textContent = text;
    return line;
  }));
}

function renderCalculation(result) {
  if (!result) {
    byId("discount-step").textContent = "Enter valid inputs to see the calculation.";
    writeSteps("black-steps", []);
    writeSteps("normal-steps", []);
    return;
  }
  byId("discount-step").textContent = `Forward = ${number.format(result.forward)} points · Discount factor = ${result.discount.toFixed(5)}`;
  const black = result.blackTerms;
  const normal = result.normalTerms;
  const isCall = inputs.type === "call";
  const discount = result.discount.toFixed(5);
  const deterministic = "With zero time or volatility, discount the payoff calculated at the forward.";
  const blackLines = !black ? [
    result.black76 === null ? "The log of forward ÷ strike is defined here only for positive inputs." : deterministic,
  ] : [
    "d₁ = ln(F ÷ K) ÷ (σ√T) + σ√T ÷ 2. Then d₂ = d₁ − σ√T.",
    `d₁ = ${black.d1.toFixed(4)} and d₂ = ${black.d2.toFixed(4)}.`,
    isCall ? "Call = discount × [F × Φ(d₁) − K × Φ(d₂)]." : "Put = discount × [K × Φ(−d₂) − F × Φ(−d₁)].",
    `${discount} × (${premium.format(isCall ? black.forwardTerm : black.strikeTerm)} − ${premium.format(isCall ? black.strikeTerm : black.forwardTerm)}) ≈ ${premium.format(result.black76)} points.`,
  ];
  const normalLines = !normal ? [deterministic] : [
    `Expiry standard deviation σₙ√T = ${number.format(normal.normalWidth)} points.`,
    `Directional difference m = ${isCall ? "F − K" : "K − F"} and z = m ÷ (σₙ√T) = ${normal.z.toFixed(4)}.`,
    "Premium = discount × [m × Φ(z) + σₙ√T × φ(z)].",
    `${discount} × (${premium.format(normal.directionalTerm)} + ${premium.format(normal.volatilityTerm)}) ≈ ${premium.format(result.bachelier)} points.`,
  ];
  writeSteps("black-steps", blackLines);
  writeSteps("normal-steps", normalLines);
}

function renderExpiry() {
  const blackUnavailable = currentPrice?.black76 == null;
  premiumModel.options[0].disabled = blackUnavailable;
  if (blackUnavailable) premiumModel.value = "bachelier";

  const explanation = byId("result-explanation");
  const paid = currentPrice?.[premiumModel.value];
  if (paid == null || !settlement.validity.valid) {
    explanation.textContent = "Enter valid pricing inputs and a settlement level.";
    for (const id of ["gross", "paid", "net", "break-even"]) byId(id).textContent = "—";
    return;
  }
  const { strike, type } = inputs;
  const level = settlement.valueAsNumber;
  const outcome = Pricing.expiryOutcome(level, strike, type, paid);
  const terms = type === "call" ? [level, strike] : [strike, level];
  const formula = `max(${number.format(terms[0])} − (${number.format(terms[1])}), 0)`;
  explanation.textContent = outcome.gross > 0
    ? `The ${type} finishes in the money. Gross payoff is ${formula}.`
    : `The ${type} has no payoff at this settlement. Gross payoff is ${formula}.`;
  byId("gross").textContent = premium.format(outcome.gross);
  byId("paid").textContent = premium.format(paid);
  byId("net").textContent = premium.format(outcome.net);
  byId("break-even").textContent = premium.format(outcome.breakEven);
}

function drawChart() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);
  ctx.font = "12px system-ui";
  ctx.fillStyle = "#506266";
  if (!inputs || width < 100) {
    if (!inputs) ctx.fillText("Enter valid inputs to draw the chart.", 12, 24);
    return;
  }

  const { spot, strike, time, logVol, normalVol, type } = inputs;
  const spread = Math.max(scenario === "set50" ? 30 : 8, Math.abs(spot) * logVol * Math.sqrt(time),
    normalVol * Math.sqrt(time)) * 1.15;
  const low = Math.min(spot, strike) - spread;
  const high = Math.max(spot, strike) + spread;
  const levels = Array.from({ length: 161 }, (_, i) => low + (high - low) * i / 160);
  const points = levels.map(level => ({
    level, ...Pricing.price({ ...inputs, spot: level }), payoff: Pricing.payoff(level, strike, type),
  }));
  const ymax = Math.max(1e-6, ...points.flatMap(p => [p.black76 ?? 0, p.bachelier, p.payoff])) * 1.08;

  const left = 54, right = width - 18, top = 14, bottom = height - 45;
  const x = level => left + (level - low) / (high - low) * (right - left);
  const y = value => bottom - value / ymax * (bottom - top);
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    const value = i / 4 * ymax;
    ctx.strokeStyle = "#e0e8e4";
    ctx.beginPath(); ctx.moveTo(left, y(value)); ctx.lineTo(right, y(value)); ctx.stroke();
    ctx.fillText(axisNumber.format(value), left - 7, y(value) + 4);
  }
  ctx.textAlign = "center";
  const xSteps = width < 430 ? 3 : 5;
  for (let i = 0; i <= xSteps; i++) {
    const level = low + (high - low) * i / xSteps;
    ctx.fillText(axisNumber.format(level), x(level), bottom + 18);
  }
  ctx.fillText("Underlying level (points)", (left + right) / 2, height - 5);
  ctx.save();
  ctx.translate(11, (top + bottom) / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("Premium / payoff (points)", 0, 0);
  ctx.restore();

  ctx.save();
  ctx.beginPath(); ctx.rect(left, top, right - left, bottom - top); ctx.clip();
  ctx.strokeStyle = "#899b90";
  ctx.setLineDash([3, 5]);
  ctx.beginPath(); ctx.moveTo(x(spot), top); ctx.lineTo(x(spot), bottom); ctx.stroke();
  for (const series of ["payoff", "black76", "bachelier"]) {
    ctx.strokeStyle = colors[series];
    ctx.lineWidth = 2.4;
    ctx.setLineDash(series === "payoff" ? [6, 5] : []);
    ctx.beginPath();
    let started = false;
    for (const point of points) {
      if (point[series] == null) { started = false; continue; }
      if (started) ctx.lineTo(x(point.level), y(point[series]));
      else ctx.moveTo(x(point.level), y(point[series]));
      started = true;
    }
    ctx.stroke();
  }
  ctx.restore();
}

for (const button of document.querySelectorAll("[data-scenario]")) {
  button.addEventListener("click", () => useScenario(button.dataset.scenario));
}
for (const button of document.querySelectorAll("[data-offset]")) {
  button.addEventListener("click", () => {
    if (!inputs) return;
    settlement.value = inputs.strike + Number(button.dataset.offset) * (scenario === "set50" ? 50 : 5);
    renderExpiry();
  });
}
settlement.addEventListener("input", renderExpiry);
premiumModel.addEventListener("change", renderExpiry);
form.addEventListener("input", refresh);
form.addEventListener("submit", event => event.preventDefault());
new ResizeObserver(drawChart).observe(canvas);
useScenario("set50");
