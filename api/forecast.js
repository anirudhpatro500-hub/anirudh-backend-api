// PharmaDemand forecast API — POST /api/forecast
// Body: { "sales": [12, 15, 11, 18, 20, 17, 22], "stock": 40, "expiryDays": 25 }
// Weighted moving-average forecast with reorder + expiry-risk alerts.

function readBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return req.body;
}

module.exports = (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Use POST with JSON body { sales, stock, expiryDays }" });
  }

  const { sales, stock = 0, expiryDays = 365 } = readBody(req);
  if (!Array.isArray(sales) || sales.length < 3 || sales.some((n) => typeof n !== "number" || n < 0)) {
    return res.status(400).json({ error: "sales must be an array of at least 3 non-negative numbers (daily units sold)" });
  }

  // Weighted moving average: recent days count more.
  let weighted = 0, weights = 0;
  sales.forEach((value, i) => {
    const w = i + 1;
    weighted += value * w;
    weights += w;
  });
  const dailyForecast = weighted / weights;
  const weeklyForecast = dailyForecast * 7;
  const daysOfStock = dailyForecast > 0 ? stock / dailyForecast : Infinity;

  const alerts = [];
  if (daysOfStock < 7) alerts.push("REORDER: stock may finish within a week");
  if (expiryDays <= 30 && daysOfStock > expiryDays) {
    alerts.push("EXPIRY RISK: stock may expire before it sells");
  }
  if (!alerts.length) alerts.push("OK: stock level looks healthy");

  return res.status(200).json({
    dailyForecast: Number(dailyForecast.toFixed(2)),
    weeklyForecast: Number(weeklyForecast.toFixed(2)),
    daysOfStockLeft: Number.isFinite(daysOfStock) ? Number(daysOfStock.toFixed(1)) : null,
    suggestedReorderQty: Math.max(0, Math.ceil(weeklyForecast * 2 - stock)),
    alerts,
  });
};
