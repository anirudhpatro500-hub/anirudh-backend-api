// Shared helpers for Anirudh Backend API serverless functions.
// Files starting with "_" are not exposed as routes on Vercel.

function cors(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  return false;
}

function readBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return null; }
  }
  return req.body;
}

function query(req) {
  if (req.query && typeof req.query === "object") return req.query;
  try {
    const url = new URL(req.url || "/", "http://localhost");
    return Object.fromEntries(url.searchParams.entries());
  } catch {
    return {};
  }
}

function bad(res, message) {
  return res.status(400).json({ error: message });
}

function notFound(res, message) {
  return res.status(404).json({ error: message });
}

function methodNotAllowed(res, allowed) {
  res.setHeader("Allow", allowed);
  return res.status(405).json({ error: "Method not allowed. Use: " + allowed });
}

function isPositiveNumber(n) {
  return typeof n === "number" && Number.isFinite(n) && n > 0;
}

function isNonNegativeNumber(n) {
  return typeof n === "number" && Number.isFinite(n) && n >= 0;
}

function round2(n) {
  return Number(n.toFixed(2));
}

let counter = 1000;
function nextId(prefix) {
  counter += 1;
  return prefix + "-" + counter;
}

module.exports = { cors, readBody, query, bad, notFound, methodNotAllowed, isPositiveNumber, isNonNegativeNumber, round2, nextId };
