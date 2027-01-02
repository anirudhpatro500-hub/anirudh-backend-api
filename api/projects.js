const { cors, readBody, query, bad, notFound, methodNotAllowed, nextId, round2 } = require("./_lib");

// Backends for Pomodoro, Expense Tracker, Kanban, AlgoTrade and WeatherNow.
// Combined into one serverless function to stay within the free plan limit.
// Public routes /api/pomodoro, /api/expense, /api/kanban, /api/trade and
// /api/weather are rewritten here by vercel.json.
// Demo stores are in memory; production should use a database.


// Pomodoro Focus Pro backend: focus sessions and daily totals.
// Demo store is in memory; production should use a database.
const sessions = [];

const pomodoro = (req, res) => {
  if (cors(req, res)) return;
  if (req.method === "GET") {
    const totalMinutes = sessions.reduce((n, s) => n + s.minutes, 0);
    return res.status(200).json({
      service: "pomodoro", sessions: sessions.slice(-20),
      totalSessions: sessions.length, totalMinutes,
      note: "In-memory demo store. Resets on cold start."
    });
  }
  if (req.method !== "POST") return methodNotAllowed(res, "GET, POST");
  const body = readBody(req);
  if (!body) return bad(res, "Invalid JSON body.");
  const minutes = Number(body.minutes);
  if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 480) {
    return bad(res, "minutes must be between 1 and 480.");
  }
  const session = {
    id: nextId("focus"), minutes,
    label: String(body.label || "Focus").slice(0, 80),
    completedAt: new Date().toISOString()
  };
  sessions.push(session);
  return res.status(201).json({ session, totalSessions: sessions.length });
};


// Expense Tracker Pro backend: add expenses, category and month totals.
const expenses = [];

const expense = (req, res) => {
  if (cors(req, res)) return;
  if (req.method === "GET") {
    const byCategory = {};
    let total = 0;
    for (const e of expenses) {
      byCategory[e.category] = round2((byCategory[e.category] || 0) + e.amount);
      total = round2(total + e.amount);
    }
    return res.status(200).json({
      service: "expense", expenses: expenses.slice(-50), total, byCategory,
      note: "In-memory demo store. Resets on cold start."
    });
  }
  if (req.method !== "POST") return methodNotAllowed(res, "GET, POST");
  const body = readBody(req);
  if (!body) return bad(res, "Invalid JSON body.");
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0) return bad(res, "amount must be a positive number.");
  const expense = {
    id: nextId("exp"), amount: round2(amount),
    category: String(body.category || "Other").slice(0, 40),
    note: String(body.note || "").slice(0, 120),
    date: String(body.date || new Date().toISOString().slice(0, 10))
  };
  expenses.push(expense);
  return res.status(201).json({ expense });
};


// Kanban Task Board backend: create tasks and move them between columns.
const COLUMNS = ["todo", "doing", "done"];
const tasks = [
  { id: "task-1", title: "Plan the week", column: "todo", priority: "medium" },
  { id: "task-2", title: "Build backend APIs", column: "doing", priority: "high" },
  { id: "task-3", title: "Publish GitHub profile", column: "done", priority: "low" }
];

const kanban = (req, res) => {
  if (cors(req, res)) return;
  if (req.method === "GET") {
    const board = { todo: [], doing: [], done: [] };
    tasks.forEach((t) => board[t.column].push(t));
    return res.status(200).json({
      service: "kanban", board, total: tasks.length,
      note: "In-memory demo store. Resets on cold start."
    });
  }
  if (req.method !== "POST") return methodNotAllowed(res, "GET, POST");
  const body = readBody(req);
  if (!body) return bad(res, "Invalid JSON body.");
  if (body.action === "move") {
    const task = tasks.find((t) => t.id === body.id);
    if (!task) return notFound(res, "Task not found.");
    if (!COLUMNS.includes(body.column)) return bad(res, "column must be todo, doing or done.");
    task.column = body.column;
    return res.status(200).json({ task });
  }
  const title = String(body.title || "").trim();
  if (!title) return bad(res, "title is required.");
  const task = {
    id: nextId("task"), title: title.slice(0, 120),
    column: COLUMNS.includes(body.column) ? body.column : "todo",
    priority: ["low", "medium", "high"].includes(body.priority) ? body.priority : "medium"
  };
  tasks.push(task);
  return res.status(201).json({ task });
};


// AlgoTrade Backtester backend: moving-average crossover on supplied prices.
// Educational only. Not financial advice.
function average(values) {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

const trade = (req, res) => {
  if (cors(req, res)) return;
  if (req.method === "GET") {
    return res.status(200).json({
      service: "trade",
      usage: "POST { prices: [100, 101, ...], shortWindow: 3, longWindow: 5 }",
      disclaimer: "Educational backtest only. Not financial advice."
    });
  }
  if (req.method !== "POST") return methodNotAllowed(res, "GET, POST");
  const body = readBody(req);
  if (!body) return bad(res, "Invalid JSON body.");
  const prices = Array.isArray(body.prices) ? body.prices.map(Number).filter((n) => Number.isFinite(n) && n > 0) : [];
  const shortWindow = Math.max(1, Number(body.shortWindow) || 3);
  const longWindow = Math.max(shortWindow + 1, Number(body.longWindow) || 5);
  if (prices.length <= longWindow) return bad(res, "Send more prices than the long window.");
  let cash = 100000, shares = 0, trades = 0, wins = 0, buyPrice = 0, peak = cash, maxDrawdown = 0;
  for (let i = longWindow; i < prices.length; i++) {
    const shortAvg = average(prices.slice(i - shortWindow, i));
    const longAvg = average(prices.slice(i - longWindow, i));
    const price = prices[i];
    if (shortAvg > longAvg && shares === 0) {
      shares = cash / price; buyPrice = price; cash = 0; trades++;
    } else if (shortAvg < longAvg && shares > 0) {
      cash = shares * price; if (price > buyPrice) wins++;
      shares = 0; trades++;
    }
    const value = cash + shares * price;
    peak = Math.max(peak, value);
    maxDrawdown = Math.max(maxDrawdown, (peak - value) / peak * 100);
  }
  const finalValue = cash + shares * prices[prices.length - 1];
  return res.status(200).json({
    service: "trade", startingCash: 100000, finalValue: round2(finalValue),
    returnPercent: round2((finalValue - 100000) / 1000),
    trades, winRatePercent: trades ? round2(wins / Math.max(1, Math.floor(trades / 2)) * 100) : 0,
    maxDrawdownPercent: round2(maxDrawdown),
    disclaimer: "Educational backtest only. Not financial advice."
  });
};


// WeatherNow backend: city search + forecast proxy using free Open-Meteo.
// No API key needed. Keeps the frontend simple and adds validation.
const weather = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "GET") return methodNotAllowed(res, "GET");
  const city = String(query(req).city || "").trim();
  if (!city) return bad(res, "Use ?city=Bhubaneswar");
  try {
    const geoRes = await fetch(
      "https://geocoding-api.open-meteo.com/v1/search?count=1&name=" + encodeURIComponent(city)
    );
    const geo = await geoRes.json();
    if (!geo.results || !geo.results.length) return bad(res, "City not found.");
    const place = geo.results[0];
    const wxRes = await fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=" + place.latitude +
      "&longitude=" + place.longitude +
      "&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m" +
      "&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto"
    );
    const wx = await wxRes.json();
    return res.status(200).json({
      service: "weather",
      place: { name: place.name, country: place.country, latitude: place.latitude, longitude: place.longitude },
      current: wx.current, daily: wx.daily, source: "Open-Meteo"
    });
  } catch (err) {
    return res.status(502).json({ error: "Weather service unavailable. Try again." });
  }
};


const HANDLERS = { pomodoro, expense, kanban, trade, weather };

module.exports = async (req, res) => {
  const action = String(query(req).action || "");
  const handler = HANDLERS[action];
  if (!handler) return bad(res, "Unknown project backend.");
  return handler(req, res);
};
