// TrackMyFleet GPS backend — /api/fleet
// GET              -> simulated vehicle positions (computed from time)
// GET ?demo=theft  -> forces a Fuel Guard theft alert for demo
// SIMULATION ONLY: no real GPS data. Positions are deterministic functions of time.

const { cors, query, methodNotAllowed, round2 } = require("./_lib");

// Base points around Bhubaneswar, Odisha.
const VEHICLES = [
  { id: "OD02-AB-1234", name: "Delivery Van 1", type: "van", lat: 20.2961, lng: 85.8245, phase: 0.0, speedBase: 34, fuelBase: 72 },
  { id: "OD02-CD-5678", name: "School Bus 2", type: "bus", lat: 20.2700, lng: 85.8400, phase: 1.7, speedBase: 26, fuelBase: 58 },
  { id: "OD02-EF-9012", name: "Truck 3", type: "truck", lat: 20.3200, lng: 85.8000, phase: 3.1, speedBase: 42, fuelBase: 81 },
  { id: "OD02-GH-3456", name: "Auto 4", type: "auto", lat: 20.2850, lng: 85.8550, phase: 4.4, speedBase: 22, fuelBase: 44 },
  { id: "OD02-IJ-7890", name: "Delivery Van 5", type: "van", lat: 20.3050, lng: 85.8700, phase: 5.6, speedBase: 31, fuelBase: 66 },
  // Parked vehicle: fuel slowly drains in simulation; Fuel Guard watches it.
  { id: "OD02-KL-2468", name: "Parked Truck 6", type: "truck", lat: 20.2600, lng: 85.8150, phase: 0, speedBase: 0, fuelBase: 63, parked: true },
];

function vehicleAt(v, nowSeconds, forceTheft) {
  if (v.parked) {
    // Fuel drains 1% every 10 minutes of wall-clock time, cycling daily.
    const drained = Math.floor(nowSeconds / 600) % 40;
    let fuel = v.fuelBase - drained;
    if (forceTheft) fuel = 41; // sudden drop for demo
    return {
      id: v.id, name: v.name, type: v.type,
      lat: v.lat, lng: v.lng, speedKmh: 0, fuelPercent: fuel,
      status: "parked",
      fuelGuardAlert: fuel < 45
        ? {
            type: "possible-fuel-theft",
            vehicleId: v.id,
            message: "Parked vehicle fuel dropped to " + fuel + "% — possible fuel theft. Check the vehicle.",
            at: new Date().toISOString(),
          }
        : null,
    };
  }
  const t = nowSeconds / 60 + v.phase * 10; // minutes-scale movement
  const lat = v.lat + Math.sin(t / 9 + v.phase) * 0.018;
  const lng = v.lng + Math.cos(t / 11 + v.phase) * 0.022;
  const speed = Math.max(0, Math.round(v.speedBase + Math.sin(t / 3 + v.phase) * 9));
  const fuel = Math.max(8, Math.round(v.fuelBase - (nowSeconds / 3600) % 20));
  return {
    id: v.id, name: v.name, type: v.type,
    lat: round2(lat * 10000) / 10000, lng: round2(lng * 10000) / 10000,
    speedKmh: speed, fuelPercent: fuel,
    status: speed > 2 ? "moving" : "idle",
    fuelGuardAlert: null,
  };
}

module.exports = (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "GET") return methodNotAllowed(res, "GET");

  const q = query(req);
  const nowSeconds = Math.floor(Date.now() / 1000);
  const vehicles = VEHICLES.map((v) => vehicleAt(v, nowSeconds, q.demo === "theft"));
  const alerts = vehicles.map((v) => v.fuelGuardAlert).filter(Boolean);

  return res.status(200).json({
    simulation: true,
    note: "Simulated fleet around Bhubaneswar. No real GPS data. Add ?demo=theft to force a Fuel Guard alert.",
    generatedAt: new Date().toISOString(),
    vehicles: vehicles.map(({ fuelGuardAlert, ...v }) => v),
    alerts,
    summary: {
      total: vehicles.length,
      moving: vehicles.filter((v) => v.status === "moving").length,
      parked: vehicles.filter((v) => v.status === "parked").length,
      alerts: alerts.length,
    },
  });
};
