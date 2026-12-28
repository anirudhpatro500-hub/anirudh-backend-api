// CyberShield password auditor API — POST /api/password-audit
// Body: { "password": "..." }
// The password is scored in memory only. It is never stored or logged.

const COMMON = ["password", "123456", "qwerty", "admin", "letmein", "india", "iloveyou", "welcome"];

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
    return res.status(405).json({ error: 'Use POST with JSON body { "password": "..." }' });
  }

  const { password } = readBody(req);
  if (!password || typeof password !== "string") {
    return res.status(400).json({ error: "password (string) is required" });
  }

  let score = 0;
  const tips = [];
  if (password.length >= 8) score += 20; else tips.push("Use at least 8 characters");
  if (password.length >= 12) score += 20; else tips.push("12+ characters is much stronger");
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 15;
  else tips.push("Mix uppercase and lowercase letters");
  if (/\d/.test(password)) score += 15; else tips.push("Add numbers");
  if (/[^A-Za-z0-9]/.test(password)) score += 20; else tips.push("Add symbols like @ # $ %");
  if (new Set(password).size >= 8) score += 10;

  const lower = password.toLowerCase();
  if (COMMON.some((word) => lower.includes(word))) {
    score = Math.min(score, 35);
    tips.push("Avoid common words and sequences");
  }

  const grade = score >= 85 ? "Excellent" : score >= 65 ? "Strong" : score >= 45 ? "Medium" : "Weak";
  return res.status(200).json({ score, grade, tips, note: "Scored in memory only — never stored or logged." });
};
