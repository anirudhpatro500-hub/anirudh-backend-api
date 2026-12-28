// Health check endpoint — GET /api/health
module.exports = (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.status(200).json({
    status: "ok",
    service: "Anirudh Backend API",
    version: "1.0.0",
    endpoints: [
      "GET  /api/health",
      "POST /api/forecast        { sales: number[], stock: number, expiryDays: number }",
      "POST /api/search          { query: string }",
      "POST /api/password-audit  { password: string }",
    ],
    author: "Anirudh Patro",
    timestamp: new Date().toISOString(),
  });
};
