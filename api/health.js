// Health check endpoint — GET /api/health
module.exports = (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.status(200).json({
    status: "ok",
    service: "Anirudh Backend API",
    version: "3.0.0",
    endpoints: [
      "GET  /api/health",
      "POST /api/forecast        { sales: number[], stock: number, expiryDays: number }",
      "POST /api/search          { query: string }",
      "POST /api/password-audit  { password: string }",
      "GET  /api/shop            ShopSuite products, udhaar customers, stats",
      "POST /api/shop            { action: bill|payment, ... }",
      "GET  /api/food            FoodFleet menu (GET ?orders=1 for orders)",
      "POST /api/food            { action: order|status, ... }",
      "GET  /api/learn           LearnPath courses (GET ?quiz=1 for questions)",
      "POST /api/learn           { action: quiz|teachback, ... }",
      "GET  /api/store           BazaarKart products + group buy",
      "POST /api/store           { action: order|groupbuy, ... }",
      "GET  /api/fleet           TrackMyFleet simulated vehicles + Fuel Guard alerts",
      "POST /api/gst             GST invoice totals / { action: validate-gstin, gstin }",
      "GET  /api/vision          VisionGuard counts (no video stored)",
      "POST /api/vision          { action: event, type: motion|entered|left, zone }",
      "GET  /api/pomodoro        Pomodoro sessions + totals",
      "POST /api/pomodoro        { minutes, label }",
      "GET  /api/expense         Expenses + category totals",
      "POST /api/expense         { amount, category, note }",
      "GET  /api/kanban          Task board (todo/doing/done)",
      "POST /api/kanban          { title, priority } or { action: move, id, column }",
      "POST /api/trade           { prices, shortWindow, longWindow } educational backtest",
      "GET  /api/weather?city=   WeatherNow forecast via Open-Meteo",
    ],
    note: "Demo persistence: in-memory state resets on cold start. Production path: MongoDB Atlas / Supabase. See BACKEND.md.",
    author: "Anirudh Patro",
    timestamp: new Date().toISOString(),
  });
};
