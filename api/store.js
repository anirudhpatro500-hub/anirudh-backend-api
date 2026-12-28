// BazaarKart e-commerce backend — /api/store
// GET                                  -> products + group-buy state
// POST { action:"order", items:[{id,qty}], customer:{name,phone,address} }
// POST { action:"groupbuy" }           -> join Mohalla Group Buy
// Demo only: no real payment is processed. In-memory state resets on cold start.

const { cors, readBody, bad, notFound, methodNotAllowed, isPositiveNumber, round2, nextId } = require("./_lib");

const PRODUCTS = [
  { id: 1, name: "Cotton Kurta", category: "Fashion", price: 899, mrp: 1499 },
  { id: 2, name: "Running Shoes", category: "Fashion", price: 1499, mrp: 2499 },
  { id: 3, name: "Steel Water Bottle 1L", category: "Home", price: 399, mrp: 699 },
  { id: 4, name: "LED Desk Lamp", category: "Home", price: 649, mrp: 1099 },
  { id: 5, name: "Wireless Earbuds", category: "Electronics", price: 1299, mrp: 2999 },
  { id: 6, name: "Phone Stand", category: "Electronics", price: 299, mrp: 599 },
  { id: 7, name: "Yoga Mat", category: "Fitness", price: 549, mrp: 999 },
  { id: 8, name: "Dumbbell Set 5kg", category: "Fitness", price: 1199, mrp: 1899 },
  { id: 9, name: "Notebook Pack (6)", category: "Stationery", price: 249, mrp: 420 },
  { id: 10, name: "Gel Pens (10)", category: "Stationery", price: 149, mrp: 250 },
  { id: 11, name: "Backpack 25L", category: "Fashion", price: 1099, mrp: 1799 },
  { id: 12, name: "Mixer Grinder 500W", category: "Home", price: 2299, mrp: 3999 },
];

const GROUP = {
  productName: "Monthly Kirana Family Pack",
  basePrice: 2499,
  members: 2,
  tiers: [
    { members: 3, discount: 10 },
    { members: 5, discount: 20 },
    { members: 10, discount: 30 },
  ],
};

function groupView() {
  const unlocked = [...GROUP.tiers].reverse().find((t) => GROUP.members >= t.members);
  const discount = unlocked ? unlocked.discount : 0;
  const next = GROUP.tiers.find((t) => GROUP.members < t.members);
  return {
    productName: GROUP.productName,
    basePrice: GROUP.basePrice,
    members: GROUP.members,
    discountPercent: discount,
    currentPrice: round2(GROUP.basePrice * (1 - discount / 100)),
    nextTier: next ? { membersNeeded: next.members - GROUP.members, discountPercent: next.discount } : null,
    tiers: GROUP.tiers,
  };
}

module.exports = (req, res) => {
  if (cors(req, res)) return;

  if (req.method === "GET") {
    return res.status(200).json({
      products: PRODUCTS.map((p) => ({ ...p, discountPercent: Math.round((1 - p.price / p.mrp) * 100) })),
      categories: [...new Set(PRODUCTS.map((p) => p.category))],
      groupBuy: groupView(),
      persistence: "demo in-memory state; resets on cold start",
    });
  }
  if (req.method !== "POST") return methodNotAllowed(res, "GET, POST");

  const body = readBody(req);
  if (!body) return bad(res, "Invalid JSON body");

  if (body.action === "order") {
    const { items, customer } = body;
    if (!Array.isArray(items) || items.length === 0) {
      return bad(res, "items must be a non-empty array of {id, qty}");
    }
    if (!customer || typeof customer !== "object") {
      return bad(res, "customer {name, phone, address} is required");
    }
    if (!customer.name || typeof customer.name !== "string" || customer.name.trim().length < 2) {
      return bad(res, "customer.name is required");
    }
    if (!customer.phone || !/^[6-9]\d{9}$/.test(String(customer.phone).replace(/\s/g, ""))) {
      return bad(res, "customer.phone must be a valid 10-digit Indian mobile number");
    }
    if (!customer.address || typeof customer.address !== "string" || customer.address.trim().length < 10) {
      return bad(res, "customer.address must be at least 10 characters");
    }
    let subtotal = 0;
    let mrpTotal = 0;
    const lines = [];
    for (const item of items) {
      if (!item || !Number.isInteger(item.id) || !isPositiveNumber(item.qty) || item.qty > 20) {
        return bad(res, "Each item needs an integer id and qty between 1 and 20");
      }
      const product = PRODUCTS.find((p) => p.id === item.id);
      if (!product) return notFound(res, "Unknown product id: " + item.id);
      subtotal += product.price * item.qty;
      mrpTotal += product.mrp * item.qty;
      lines.push({ id: product.id, name: product.name, price: product.price, qty: item.qty, amount: round2(product.price * item.qty) });
    }
    subtotal = round2(subtotal);
    const delivery = subtotal >= 499 ? 0 : 49;
    return res.status(201).json({
      order: {
        orderId: nextId("BK"),
        items: lines,
        subtotal,
        mrpTotal: round2(mrpTotal),
        youSaved: round2(mrpTotal - subtotal),
        delivery,
        total: round2(subtotal + delivery),
        customer: { name: customer.name.trim(), phone: String(customer.phone) },
        status: "Confirmed (demo — no payment processed)",
        createdAt: new Date().toISOString(),
      },
    });
  }

  if (body.action === "groupbuy") {
    GROUP.members += 1;
    return res.status(200).json({ joined: true, groupBuy: groupView() });
  }

  return bad(res, 'action must be "order" or "groupbuy"');
};
