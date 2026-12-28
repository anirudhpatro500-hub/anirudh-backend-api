// ShopSuite ERP backend — /api/shop
// GET                              -> products, customers (with udhaar risk), stats
// POST { action:"bill", items:[{id,qty}], gstRate }      -> create invoice, decrement stock
// POST { action:"payment", customerId, amount }          -> record udhaar payment
// Demo state is in-memory and resets on cold start. Production: MongoDB Atlas.

const { cors, readBody, bad, notFound, methodNotAllowed, isPositiveNumber, round2, nextId } = require("./_lib");

function dateInDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const state = {
  products: [
    { id: 1, name: "Basmati Rice 5kg", price: 449, stock: 24, unit: "packet", expiry: dateInDays(180) },
    { id: 2, name: "Aashirvaad Atta 10kg", price: 425, stock: 18, unit: "packet", expiry: dateInDays(90) },
    { id: 3, name: "Tata Salt 1kg", price: 28, stock: 60, unit: "packet", expiry: dateInDays(365) },
    { id: 4, name: "Amul Taaza Milk 1L", price: 66, stock: 14, unit: "litre", expiry: dateInDays(2) },
    { id: 5, name: "Farm Eggs (12)", price: 84, stock: 15, unit: "dozen", expiry: dateInDays(5) },
    { id: 6, name: "Toor Dal 1kg", price: 165, stock: 13, unit: "kg", expiry: dateInDays(120) },
    { id: 7, name: "Sunflower Oil 1L", price: 145, stock: 22, unit: "litre", expiry: dateInDays(200) },
    { id: 8, name: "Sugar 1kg", price: 45, stock: 38, unit: "kg", expiry: dateInDays(300) },
    { id: 9, name: "Maggi Noodles (Pack of 12)", price: 168, stock: 12, unit: "packet", expiry: dateInDays(6) },
    { id: 10, name: "Parle-G Biscuits 800g", price: 90, stock: 20, unit: "packet", expiry: dateInDays(45) },
  ],
  customers: [
    { id: 1, name: "Ramesh Kumar", pending: 2450, daysOverdue: 18 },
    { id: 2, name: "Sunita Devi", pending: 850, daysOverdue: 4 },
    { id: 3, name: "Imran Sheikh", pending: 5200, daysOverdue: 42 },
    { id: 4, name: "Priya Sharma", pending: 0, daysOverdue: 0 },
  ],
  invoices: [],
  salesToday: 0,
};

function riskScore(c) {
  if (c.pending <= 0) return 0;
  return Math.round(Math.min(50, c.pending / 100) + Math.min(50, c.daysOverdue * 1.25));
}

function customerView(c) {
  const score = riskScore(c);
  return { ...c, riskScore: score, riskLevel: score >= 65 ? "High" : score >= 30 ? "Medium" : "Low" };
}

function daysUntil(dateStr) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Math.round((new Date(dateStr + "T00:00:00") - today) / 86400000);
}

function dashboard() {
  return {
    products: state.products.map((p) => ({ ...p, expiryDaysLeft: daysUntil(p.expiry), lowStock: p.stock <= 5 })),
    customers: state.customers.map(customerView),
    stats: {
      totalProducts: state.products.length,
      lowStockCount: state.products.filter((p) => p.stock <= 5).length,
      expiringSoonCount: state.products.filter((p) => daysUntil(p.expiry) <= 7).length,
      stockValue: round2(state.products.reduce((s, p) => s + p.price * p.stock, 0)),
      totalUdhaarPending: round2(state.customers.reduce((s, c) => s + c.pending, 0)),
      salesToday: round2(state.salesToday),
      billsToday: state.invoices.length,
    },
    persistence: "demo in-memory state; resets on cold start",
  };
}

module.exports = (req, res) => {
  if (cors(req, res)) return;

  if (req.method === "GET") {
    return res.status(200).json(dashboard());
  }
  if (req.method !== "POST") return methodNotAllowed(res, "GET, POST");

  const body = readBody(req);
  if (!body) return bad(res, "Invalid JSON body");

  if (body.action === "bill") {
    const { items, gstRate = 0 } = body;
    if (!Array.isArray(items) || items.length === 0) {
      return bad(res, "items must be a non-empty array of {id, qty}");
    }
    if (typeof gstRate !== "number" || gstRate < 0 || gstRate > 28) {
      return bad(res, "gstRate must be a number between 0 and 28");
    }
    const lines = [];
    for (const item of items) {
      if (!item || !Number.isInteger(item.id) || !isPositiveNumber(item.qty)) {
        return bad(res, "Each item needs an integer id and a positive qty");
      }
      const product = state.products.find((p) => p.id === item.id);
      if (!product) return notFound(res, "Unknown product id: " + item.id);
      if (item.qty > product.stock) {
        return bad(res, "Insufficient stock for " + product.name + ": " + product.stock + " available");
      }
      lines.push({ product, qty: item.qty });
    }
    // All valid — now mutate.
    let subtotal = 0;
    const invoiceItems = lines.map(({ product, qty }) => {
      product.stock -= qty;
      const amount = round2(product.price * qty);
      subtotal += amount;
      return { id: product.id, name: product.name, price: product.price, qty, amount, stockLeft: product.stock };
    });
    subtotal = round2(subtotal);
    const gst = round2((subtotal * gstRate) / 100);
    const invoice = {
      invoiceId: nextId("INV"),
      items: invoiceItems,
      subtotal,
      gstRate,
      gst,
      total: round2(subtotal + gst),
      createdAt: new Date().toISOString(),
    };
    state.invoices.push(invoice);
    state.salesToday = round2(state.salesToday + invoice.total);
    return res.status(201).json({ invoice, stats: dashboard().stats });
  }

  if (body.action === "payment") {
    const { customerId, amount } = body;
    if (!Number.isInteger(customerId)) return bad(res, "customerId (integer) is required");
    if (!isPositiveNumber(amount)) return bad(res, "amount must be a positive number");
    const customer = state.customers.find((c) => c.id === customerId);
    if (!customer) return notFound(res, "Unknown customer id: " + customerId);
    if (amount > customer.pending) {
      return bad(res, "Payment exceeds pending udhaar of ₹" + customer.pending);
    }
    customer.pending = round2(customer.pending - amount);
    if (customer.pending === 0) customer.daysOverdue = 0;
    return res.status(200).json({ customer: customerView(customer), totalUdhaarPending: dashboard().stats.totalUdhaarPending });
  }

  return bad(res, 'action must be "bill" or "payment"');
};
