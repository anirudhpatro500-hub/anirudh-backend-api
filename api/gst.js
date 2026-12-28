// GST Bill Pro backend — /api/gst
// POST { sellerState, buyerState, items:[{name,hsn,qty,rate,gstRate}] }
//   -> CGST+SGST (same state) or IGST (different state), totals, amount in words
// POST { action:"validate-gstin", gstin } -> format + mod-36 checksum + state decode

const { cors, readBody, bad, methodNotAllowed, isPositiveNumber, isNonNegativeNumber, round2 } = require("./_lib");

const STATES = {
  "01": "Jammu & Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh",
  "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan",
  "09": "Uttar Pradesh", "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh",
  "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura",
  "17": "Meghalaya", "18": "Assam", "19": "West Bengal", "20": "Jharkhand",
  "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat",
  "26": "Dadra & Nagar Haveli and Daman & Diu", "27": "Maharashtra", "29": "Karnataka",
  "30": "Goa", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry",
  "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
};

const GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function gstinCheckChar(first14) {
  let factor = 2;
  let sum = 0;
  for (let i = first14.length - 1; i >= 0; i--) {
    const code = GSTIN_CHARS.indexOf(first14[i]);
    if (code === -1) return null;
    let addend = factor * code;
    factor = factor === 2 ? 1 : 2;
    addend = Math.floor(addend / 36) + (addend % 36);
    sum += addend;
  }
  return GSTIN_CHARS[(36 - (sum % 36)) % 36];
}

function validateGstin(gstin) {
  if (!gstin || typeof gstin !== "string") return { valid: false, error: "gstin (string) is required" };
  const g = gstin.trim().toUpperCase();
  const formatOk = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(g);
  if (!formatOk) {
    return { valid: false, gstin: g, error: "Invalid GSTIN format. Expected 15 characters: 2-digit state + 10-char PAN + entity + Z + check character." };
  }
  const stateCode = g.slice(0, 2);
  const expected = gstinCheckChar(g.slice(0, 14));
  const checksumOk = expected === g[14];
  return {
    valid: checksumOk && Boolean(STATES[stateCode]),
    gstin: g,
    stateCode,
    state: STATES[stateCode] || "Unknown state code",
    pan: g.slice(2, 12),
    checksumValid: checksumOk,
    ...(checksumOk ? {} : { error: "Checksum mismatch. Expected check character: " + expected }),
  };
}

// Indian numbering amount-in-words.
const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function twoDigits(n) {
  if (n < 20) return ONES[n];
  return TENS[Math.floor(n / 10)] + (n % 10 ? " " + ONES[n % 10] : "");
}

function amountInWords(amount) {
  let n = Math.round(amount);
  if (n === 0) return "Zero Rupees Only";
  const parts = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  const hundred = Math.floor(n / 100); n %= 100;
  if (crore) parts.push(twoDigits(crore) + " Crore");
  if (lakh) parts.push(twoDigits(lakh) + " Lakh");
  if (thousand) parts.push(twoDigits(thousand) + " Thousand");
  if (hundred) parts.push(ONES[hundred] + " Hundred");
  if (n) parts.push(twoDigits(n));
  return parts.join(" ") + " Rupees Only";
}

module.exports = (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "POST") return methodNotAllowed(res, "POST");

  const body = readBody(req);
  if (!body) return bad(res, "Invalid JSON body");

  if (body.action === "validate-gstin") {
    const result = validateGstin(body.gstin);
    return res.status(result.valid ? 200 : 400).json(result);
  }

  const { sellerState, buyerState, items } = body;
  if (!sellerState || typeof sellerState !== "string") return bad(res, "sellerState (string, e.g. \"Odisha\" or \"21\") is required");
  if (!buyerState || typeof buyerState !== "string") return bad(res, "buyerState (string) is required");
  if (!Array.isArray(items) || items.length === 0) return bad(res, "items must be a non-empty array");

  const sameState = sellerState.trim().toLowerCase() === buyerState.trim().toLowerCase();
  let taxableTotal = 0;
  let taxTotal = 0;
  const lines = [];
  for (const item of items) {
    if (!item || !item.name || typeof item.name !== "string") return bad(res, "Each item needs a name");
    if (!isPositiveNumber(item.qty)) return bad(res, "Item qty must be a positive number: " + item.name);
    if (!isNonNegativeNumber(item.rate)) return bad(res, "Item rate must be a non-negative number: " + item.name);
    const gstRate = item.gstRate === undefined ? 0 : item.gstRate;
    if (typeof gstRate !== "number" || gstRate < 0 || gstRate > 28) {
      return bad(res, "gstRate must be between 0 and 28: " + item.name);
    }
    const taxable = round2(item.qty * item.rate);
    const tax = round2((taxable * gstRate) / 100);
    taxableTotal += taxable;
    taxTotal += tax;
    lines.push({
      name: item.name,
      hsn: item.hsn || null,
      qty: item.qty,
      rate: item.rate,
      gstRate,
      taxableAmount: taxable,
      taxAmount: tax,
      lineTotal: round2(taxable + tax),
    });
  }
  taxableTotal = round2(taxableTotal);
  taxTotal = round2(taxTotal);
  const grandTotal = round2(taxableTotal + taxTotal);
  const half = round2(taxTotal / 2);

  return res.status(200).json({
    sellerState,
    buyerState,
    supplyType: sameState ? "Intra-state (CGST + SGST)" : "Inter-state (IGST)",
    items: lines,
    taxableTotal,
    ...(sameState
      ? { cgst: half, sgst: round2(taxTotal - half), igst: 0 }
      : { cgst: 0, sgst: 0, igst: taxTotal }),
    taxTotal,
    grandTotal,
    amountInWords: amountInWords(grandTotal),
  });
};
