// FoodFleet restaurant ordering backend — /api/food
// GET                                  -> menu (with Leftover Rescue flags)
// GET ?orders=1                        -> order list
// POST { action:"order", table, items:[{id,qty}] }        -> create order (5% GST)
// POST { action:"status", orderId, status }               -> Placed -> Preparing -> Ready
// Demo state is in-memory and resets on cold start.

const { cors, readBody, query, bad, notFound, methodNotAllowed, isPositiveNumber, round2, nextId } = require("./_lib");

const MENU = [
  { id: 1, name: "Masala Dosa", category: "South Indian", price: 120, rescue: false },
  { id: 2, name: "Idli Sambar (4 pc)", category: "South Indian", price: 80, rescue: true, rescueDiscount: 40 },
  { id: 3, name: "Paneer Butter Masala", category: "Main Course", price: 240, rescue: false },
  { id: 4, name: "Dal Tadka", category: "Main Course", price: 180, rescue: true, rescueDiscount: 30 },
  { id: 5, name: "Veg Biryani", category: "Main Course", price: 199, rescue: true, rescueDiscount: 50 },
  { id: 6, name: "Chicken Curry", category: "Main Course", price: 290, rescue: false },
  { id: 7, name: "Butter Naan", category: "Breads", price: 50, rescue: false },
  { id: 8, name: "Tandoori Roti", category: "Breads", price: 25, rescue: true, rescueDiscount: 30 },
  { id: 9, name: "Hakka Noodles", category: "Chinese", price: 170, rescue: false },
  { id: 10, name: "Veg Manchurian", category: "Chinese", price: 160, rescue: true, rescueDiscount: 40 },
  { id: 11, name: "Masala Chai", category: "Beverages", price: 40, rescue: false },
  { id: 12, name: "Sweet Lassi", category: "Beverages", price: 90, rescue: true, rescueDiscount: 30 },
  { id: 13, name: "Gulab Jamun (2 pc)", category: "Desserts", price: 70, rescue: true, rescueDiscount: 50 },
  { id: 14, name: "Rajma Chawal", category: "Main Course", price: 160, rescue: false },
  { id: 15, name: "Aloo Paratha", category: "Breads", price: 90, rescue: true, rescueDiscount: 40 },
];

const orders = [];
let wasteSaved = { meals: 0, amountSaved: 0 };

function effectivePrice(dish) {
  return dish.rescue ? round2(dish.price * (1 - dish.rescueDiscount / 100)) : dish.price;
}

function menuView() {
  return MENU.map((d) => ({ ...d, effectivePrice: effectivePrice(d) }));
}

const FLOW = ["Placed", "Preparing", "Ready"];

module.exports = (req, res) => {
  if (cors(req, res)) return;
  const q = query(req);

  if (req.method === "GET") {
    if (q.orders) {
      return res.status(200).json({ orders, wasteSaved, persistence: "demo in-memory state; resets on cold start" });
    }
    return res.status(200).json({
      menu: menuView(),
      categories: [...new Set(MENU.map((d) => d.category))],
      gstRate: 5,
      rescueNote: "Rescue dishes are discounted near closing time to reduce food waste.",
    });
  }
  if (req.method !== "POST") return methodNotAllowed(res, "GET, POST");

  const body = readBody(req);
  if (!body) return bad(res, "Invalid JSON body");

  if (body.action === "order") {
    const { table, items } = body;
    if (!Number.isInteger(table) || table < 1 || table > 100) {
      return bad(res, "table must be an integer between 1 and 100");
    }
    if (!Array.isArray(items) || items.length === 0) {
      return bad(res, "items must be a non-empty array of {id, qty}");
    }
    let subtotal = 0;
    let rescuedMeals = 0;
    let saved = 0;
    const lines = [];
    for (const item of items) {
      if (!item || !Number.isInteger(item.id) || !isPositiveNumber(item.qty) || item.qty > 50) {
        return bad(res, "Each item needs an integer id and qty between 1 and 50");
      }
      const dish = MENU.find((d) => d.id === item.id);
      if (!dish) return notFound(res, "Unknown dish id: " + item.id);
      const price = effectivePrice(dish);
      subtotal += price * item.qty;
      if (dish.rescue) {
        rescuedMeals += item.qty;
        saved += (dish.price - price) * item.qty;
      }
      lines.push({ id: dish.id, name: dish.name, price, qty: item.qty, amount: round2(price * item.qty), rescue: dish.rescue });
    }
    subtotal = round2(subtotal);
    const gst = round2(subtotal * 0.05);
    const order = {
      orderId: nextId("ORD"),
      table,
      items: lines,
      subtotal,
      gstRate: 5,
      gst,
      total: round2(subtotal + gst),
      status: "Placed",
      createdAt: new Date().toISOString(),
    };
    orders.push(order);
    wasteSaved.meals += rescuedMeals;
    wasteSaved.amountSaved = round2(wasteSaved.amountSaved + saved);
    return res.status(201).json({ order, wasteSaved });
  }

  if (body.action === "status") {
    const { orderId, status } = body;
    if (!orderId || typeof orderId !== "string") return bad(res, "orderId (string) is required");
    if (!FLOW.includes(status)) return bad(res, "status must be one of: " + FLOW.join(", "));
    const order = orders.find((o) => o.orderId === orderId);
    if (!order) return notFound(res, "Unknown order id: " + orderId);
    const current = FLOW.indexOf(order.status);
    const next = FLOW.indexOf(status);
    if (next !== current + 1) {
      return bad(res, "Invalid transition: " + order.status + " -> " + status + ". Next allowed: " + (FLOW[current + 1] || "none (order complete)"));
    }
    order.status = status;
    order.updatedAt = new Date().toISOString();
    return res.status(200).json({ order });
  }

  return bad(res, 'action must be "order" or "status"');
};
