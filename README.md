# ⚙️ Anirudh Backend API

![Node.js](https://img.shields.io/badge/Node.js-Serverless-339933?style=for-the-badge&logo=node.js&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel%20Free-000000?style=for-the-badge&logo=vercel&logoColor=white)
![API](https://img.shields.io/badge/REST-API-2563eb?style=for-the-badge)

A live **serverless backend API** combining my GitHub projects into real HTTP endpoints — deployed free on Vercel, with an interactive playground page to try every endpoint from the browser.

## Live Playground

Open the deployed site and test each API with one click — no tools needed.

## Endpoints

| Method | Route | Body | What it does |
|---|---|---|---|
| `GET` | `/api/health` | — | Server status + endpoint list |
| `POST` | `/api/forecast` | `{ "sales": [12,15,11,18,20,17,22], "stock": 40, "expiryDays": 25 }` | PharmaDemand weighted forecast, reorder & expiry-risk alerts |
| `POST` | `/api/search` | `{ "query": "emergency medicine at night" }` | DocuMind ranked document search |
| `POST` | `/api/password-audit` | `{ "password": "..." }` | CyberShield password strength score + tips (never stored/logged) |
| `GET/POST` | `/api/shop` | billing / udhaar payment | ShopSuite ERP inventory, billing, Udhaar Risk |
| `GET/POST` | `/api/food` | order / status | FoodFleet menu and orders |
| `GET/POST` | `/api/learn` | quiz / teach-back | LearnPath courses and quiz checking |
| `GET/POST` | `/api/store` | order / group buy | BazaarKart products and Mohalla Group Buy |
| `GET` | `/api/fleet` | — | TrackMyFleet simulated vehicles + Fuel Guard alerts |
| `POST` | `/api/gst` | invoice / GSTIN validate | GST Bill Pro totals and GSTIN checksum |
| `GET/POST` | `/api/vision` | count events only | VisionGuard motion and queue counts, no video stored |
| `GET/POST` | `/api/pomodoro` | `{ "minutes": 25, "label": "Study" }` | Pomodoro focus sessions and totals |
| `GET/POST` | `/api/expense` | `{ "amount": 250, "category": "Food" }` | Expense Tracker entries and category totals |
| `GET/POST` | `/api/kanban` | `{ "title": "Task" }` / move action | Kanban board tasks and columns |
| `POST` | `/api/trade` | `{ "prices": [100,102,...] }` | AlgoTrade moving-average backtest, educational only |
| `GET` | `/api/weather?city=Bhubaneswar` | — | WeatherNow forecast via free Open-Meteo |

### Example

```bash
curl -X POST https://YOUR-DEPLOYMENT.vercel.app/api/forecast \
  -H "Content-Type: application/json" \
  -d '{"sales":[12,15,11,18,20,17,22],"stock":40,"expiryDays":25}'
```

```json
{
  "dailyForecast": 17.96,
  "weeklyForecast": 125.75,
  "daysOfStockLeft": 2.2,
  "suggestedReorderQty": 212,
  "alerts": ["REORDER: stock may finish within a week"]
}
```

## Tech Stack

- **Node.js** serverless functions (zero dependencies)
- **Vercel** free Hobby deployment
- Input validation, CORS headers, proper HTTP status codes (200/400/405)

## Project Structure

```text
anirudh-backend-api/
├── api/
│   ├── health.js           # GET  /api/health
│   ├── forecast.js         # POST /api/forecast
│   ├── search.js           # POST /api/search
│   └── password-audit.js   # POST /api/password-audit
├── index.html              # Interactive API playground
└── README.md
```

## Run Locally

```bash
npm i -g vercel
vercel dev
```

## Future Improvements

- FastAPI + MongoDB version for DawaiPaas production backend
- API-key authentication and rate limiting
- More endpoints: medicine search, pharmacy listing, refill reminders

---

**Author:** Anirudh Patro · Healthcare technology + AI product builder from India
