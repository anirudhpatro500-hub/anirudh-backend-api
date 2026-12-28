// DocuMind search API — POST /api/search
// Body: { "query": "how does medicine search work" }
// Keyword-scored ranked search over a small built-in knowledge base.

const DOCUMENTS = [
  {
    title: "DawaiPaas Overview",
    text: "DawaiPaas helps people in India discover nearby pharmacies and check medicine availability. Citizens use it free, pharmacies subscribe to plans.",
  },
  {
    title: "Emergency Medicine Finding",
    text: "In an emergency, users can search for a medicine and see nearby open pharmacies, including at night, without login. For medical emergencies call 112.",
  },
  {
    title: "Pharmacy Owner Portal",
    text: "Pharmacy owners manage listings, live stock, refill requests and demand reports from the owner portal.",
  },
  {
    title: "Stock Pakka Score",
    text: "The Stock Pakka Score shows how reliable a pharmacy's stock information is, based on how recently it was updated and confirmed.",
  },
  {
    title: "Jan Aushadhi",
    text: "Jan Aushadhi stores sell quality generic medicines at lower prices. DawaiPaas highlights them so citizens can save money.",
  },
  {
    title: "Password Safety",
    text: "Use a long unique passphrase for every account, turn on two-factor authentication, and never reuse passwords across sites.",
  },
];

const STOP = new Set(["the", "a", "an", "is", "are", "how", "what", "does", "do", "to", "of", "in", "on", "for", "and", "or"]);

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
    return res.status(405).json({ error: 'Use POST with JSON body { "query": "..." }' });
  }

  const { query } = readBody(req);
  if (!query || typeof query !== "string") {
    return res.status(400).json({ error: "query (string) is required" });
  }

  const terms = query.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t));

  const results = DOCUMENTS.map((doc) => {
    const haystack = (doc.title + " " + doc.text).toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (doc.title.toLowerCase().includes(term)) score += 3;
      score += haystack.split(term).length - 1;
    }
    return { title: doc.title, snippet: doc.text, score };
  })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return res.status(200).json({ query, count: results.length, results });
};
