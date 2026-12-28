# Anirudh Backend API — Backend Documentation

A full backend for the small-business project collection, built as **zero-dependency Node.js serverless functions** (Vercel). Every endpoint is original code, validates input, returns JSON with proper status codes (200 / 201 / 400 / 404 / 405), and supports CORS including `OPTIONS` preflight.

**Base URL:** `https://anirudh-backend-api.vercel.app`

> **Honest persistence note:** state (stock, orders, group-buy members, vision counts) is **in-memory demo state and resets on cold start**. This is deliberate for a free-tier demo — it is not durable storage. Production path: MongoDB Atlas (free cluster) or Supabase, see Roadmap.

## Endpoint Table

| Method | Route | Project | Purpose |
|---|---|---|---|
| GET | `/api/health` | — | Status + full endpoint list |
| POST | `/api/forecast` | PharmaDemand AI | Weighted demand forecast + reorder/expiry alerts |
| POST | `/api/search` | DocuMind AI | Ranked document search |
| POST | `/api/password-audit` | CyberShield | Password strength score (never stored/logged) |
| GET | `/api/shop` | ShopSuite ERP | Products, udhaar customers with risk scores, dashboard stats |
| POST | `/api/shop` | ShopSuite ERP | `bill` (invoice + stock decrement), `payment` (udhaar) |
| GET | `/api/food` | FoodFleet | Menu with Leftover Rescue discounts (`?orders=1` lists orders) |
| POST | `/api/food` | FoodFleet | `order` (5% GST), `status` (Placed → Preparing → Ready) |
| GET | `/api/learn` | LearnPath LMS | Courses (`?quiz=1` questions without answers) |
| POST | `/api/learn` | LearnPath LMS | `quiz` server-side grading, `teachback` Feynman score |
| GET | `/api/store` | BazaarKart | Products + Mohalla Group Buy state |
| POST | `/api/store` | BazaarKart | `order` confirmation, `groupbuy` join |
| GET | `/api/fleet` | TrackMyFleet | Simulated vehicles + Fuel Guard alerts (`?demo=theft`) |
| POST | `/api/gst` | GST Bill Pro | Invoice tax split + amount in words; GSTIN validation |
| GET | `/api/vision` | VisionGuard | Event counts only — no video accepted or stored |
| POST | `/api/vision` | VisionGuard | Record `motion` / `entered` / `left` count events |

## Examples

### ShopSuite — create a bill

```bash
curl -X POST https://anirudh-backend-api.vercel.app/api/shop \
  -H "Content-Type: application/json" \
  -d '{"action":"bill","items":[{"id":1,"qty":2}],"gstRate":5}'
```

```json
{
  "invoice": {
    "invoiceId": "INV-1001",
    "items": [{ "id": 1, "name": "Basmati Rice 5kg", "price": 449, "qty": 2, "amount": 898, "stockLeft": 22 }],
    "subtotal": 898, "gstRate": 5, "gst": 44.9, "total": 942.9
  }
}
```

Unknown product → `404`. Quantity above stock → `400` (nothing is mutated unless the whole bill is valid).

### ShopSuite — udhaar payment

```bash
curl -X POST https://anirudh-backend-api.vercel.app/api/shop \
  -H "Content-Type: application/json" \
  -d '{"action":"payment","customerId":1,"amount":450}'
```

Returns the customer with recomputed `riskScore` (0–100 from pending amount + days overdue) and `riskLevel`. Overpayment is rejected with `400`.

### FoodFleet — order + status flow

```bash
curl -X POST https://anirudh-backend-api.vercel.app/api/food \
  -H "Content-Type: application/json" \
  -d '{"action":"order","table":5,"items":[{"id":5,"qty":2},{"id":7,"qty":2}]}'
# -> 201 { order: { orderId, subtotal: 299, gst: 14.95, total: 313.95, status: "Placed" }, wasteSaved }

curl -X POST https://anirudh-backend-api.vercel.app/api/food \
  -H "Content-Type: application/json" \
  -d '{"action":"status","orderId":"ORD-1002","status":"Preparing"}'
```

Rescue dishes are billed at their discounted price and counted in `wasteSaved`. Skipping a status (Placed → Ready) returns `400`.

### LearnPath — quiz + teach-back

```bash
curl "https://anirudh-backend-api.vercel.app/api/learn?quiz=1"
# questions + options only; correct answers never leave the server

curl -X POST https://anirudh-backend-api.vercel.app/api/learn \
  -H "Content-Type: application/json" \
  -d '{"action":"quiz","answers":[1,2,1,0,2]}'
# -> { score: 5, total: 5, percent: 100, results: [...] }

curl -X POST https://anirudh-backend-api.vercel.app/api/learn \
  -H "Content-Type: application/json" \
  -d '{"action":"teachback","lessonId":"html-structure","text":"HTML uses tags and elements..."}'
# -> { feynmanScore, coveredConcepts, missedConcepts, feedback }
```

### BazaarKart — order + group buy

```bash
curl -X POST https://anirudh-backend-api.vercel.app/api/store \
  -H "Content-Type: application/json" \
  -d '{"action":"order","items":[{"id":5,"qty":1}],"customer":{"name":"Anirudh","phone":"9876543210","address":"Bhubaneswar, Odisha 751001"}}'
# -> 201 order confirmation (demo, no payment). Free delivery at ₹499+.

curl -X POST https://anirudh-backend-api.vercel.app/api/store \
  -H "Content-Type: application/json" -d '{"action":"groupbuy"}'
# -> members, discountPercent (3→10%, 5→20%, 10→30%), currentPrice, nextTier
```

Phone must be a valid 10-digit Indian mobile; invalid customer data returns `400`.

### TrackMyFleet — simulated fleet

```bash
curl "https://anirudh-backend-api.vercel.app/api/fleet"
curl "https://anirudh-backend-api.vercel.app/api/fleet?demo=theft"
```

Positions are deterministic functions of time around Bhubaneswar — clearly labelled `simulation: true`, no real GPS data. A parked vehicle whose simulated fuel drops below 45% raises a Fuel Guard `possible-fuel-theft` alert; `?demo=theft` forces one.

### GST Bill Pro — invoice + GSTIN validation

```bash
curl -X POST https://anirudh-backend-api.vercel.app/api/gst \
  -H "Content-Type: application/json" \
  -d '{"sellerState":"Odisha","buyerState":"Maharashtra","items":[{"name":"Service","qty":1,"rate":100000,"gstRate":18}]}'
# -> { supplyType: "Inter-state (IGST)", igst: 18000, grandTotal: 118000,
#      amountInWords: "One Lakh Eighteen Thousand Rupees Only" }

curl -X POST https://anirudh-backend-api.vercel.app/api/gst \
  -H "Content-Type: application/json" \
  -d '{"action":"validate-gstin","gstin":"27AAPFU0939F1ZV"}'
# -> { valid: true, state: "Maharashtra", pan: "AAPFU0939F", checksumValid: true }
```

Same-state sales split tax into CGST + SGST; different states use IGST. GSTIN validation checks format **and** the mod-36 checksum character.

### VisionGuard — privacy-safe counts

```bash
curl -X POST https://anirudh-backend-api.vercel.app/api/vision \
  -H "Content-Type: application/json" \
  -d '{"action":"event","type":"entered","zone":"entry"}'
curl https://anirudh-backend-api.vercel.app/api/vision
# -> { counts, insideNow, recentEvents, privacy }
```

The backend **rejects any payload containing image/video fields** (`image`, `frame`, `base64`, …) with `400`. Only anonymous counts are recorded — video never leaves the user's device.

### Existing endpoints

```bash
curl https://anirudh-backend-api.vercel.app/api/health
curl -X POST https://anirudh-backend-api.vercel.app/api/forecast -H "Content-Type: application/json" \
  -d '{"sales":[12,15,11,18,20,17,22],"stock":40,"expiryDays":25}'
curl -X POST https://anirudh-backend-api.vercel.app/api/search -H "Content-Type: application/json" \
  -d '{"query":"emergency medicine at night"}'
curl -X POST https://anirudh-backend-api.vercel.app/api/password-audit -H "Content-Type: application/json" \
  -d '{"password":"password123"}'
```

## Architecture

```text
api/
├── _lib.js            shared CORS / body parsing / validation helpers (not a route)
├── health.js          GET  status + endpoint index
├── forecast.js        PharmaDemand weighted forecast
├── search.js          DocuMind ranked search
├── password-audit.js  CyberShield password scoring
├── shop.js            ShopSuite ERP (products, billing, udhaar risk)
├── food.js            FoodFleet (menu, orders, status flow, rescue)
├── learn.js           LearnPath (courses, quiz, teach-back)
├── store.js           BazaarKart (products, orders, group buy)
├── fleet.js           TrackMyFleet (time-based simulation, Fuel Guard)
├── gst.js             GST Bill Pro (tax split, words, GSTIN checksum)
└── vision.js          VisionGuard (count-only events, privacy enforced)
```

- Each file is one Vercel serverless function, CommonJS handler, zero npm dependencies.
- Validation runs before any state mutation; errors are JSON `{ "error": "..." }`.
- Seed data mirrors the frontend demos so UI and API tell the same story.

## Production Roadmap

1. **Database:** MongoDB Atlas free cluster (or Supabase Postgres) replacing in-memory state — products, orders, customers, events.
2. **Auth:** API keys per shop + JWT login for owners; role-based access (owner / staff / customer).
3. **Rate limiting & abuse protection:** per-IP limits, payload size caps, stricter CORS allowlist.
4. **Payments:** Razorpay/UPI for store and restaurant orders (currently demo confirmations only).
5. **Real GPS:** device protocol ingestion (Traccar-style) replacing the fleet simulation.
6. **Observability:** structured logs, error tracking, uptime checks on `/api/health`.
7. **FastAPI + MongoDB service** for DawaiPaas production, reusing these endpoint contracts.

---

**Author:** Anirudh Patro · Original code, built for the small-business project collection.
