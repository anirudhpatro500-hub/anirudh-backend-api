// VisionGuard backend — /api/vision
// POST { action:"event", type:"motion"|"entered"|"left", zone } -> record count only
// GET -> counts + recent event log
// PRIVACY: this backend never accepts or stores images/video. Payloads that
// contain image data fields are rejected. Only anonymous counts are kept.
// Demo state is in-memory and resets on cold start.

const { cors, readBody, bad, methodNotAllowed } = require("./_lib");

const state = {
  counts: { motion: 0, entered: 0, left: 0 },
  events: [],
};

const IMAGE_FIELDS = ["image", "video", "frame", "snapshot", "photo", "dataUrl", "base64", "pixels"];
const TYPES = ["motion", "entered", "left"];

module.exports = (req, res) => {
  if (cors(req, res)) return;

  if (req.method === "GET") {
    return res.status(200).json({
      counts: state.counts,
      insideNow: Math.max(0, state.counts.entered - state.counts.left),
      recentEvents: state.events.slice(-20).reverse(),
      privacy: "Counts only. No images or video are accepted, stored, or transmitted to this backend.",
      persistence: "demo in-memory state; resets on cold start",
    });
  }
  if (req.method !== "POST") return methodNotAllowed(res, "GET, POST");

  const body = readBody(req);
  if (!body) return bad(res, "Invalid JSON body");

  for (const field of IMAGE_FIELDS) {
    if (field in body) {
      return bad(res, "Rejected: this backend does not accept image/video data (field: " + field + "). Send counts only.");
    }
  }
  if (body.action !== "event") return bad(res, 'action must be "event"');
  if (!TYPES.includes(body.type)) return bad(res, "type must be one of: " + TYPES.join(", "));
  const zone = body.zone === undefined ? "main" : body.zone;
  if (typeof zone !== "string" || zone.length > 40) return bad(res, "zone must be a short string");

  state.counts[body.type] += 1;
  const event = { type: body.type, zone, at: new Date().toISOString() };
  state.events.push(event);
  if (state.events.length > 200) state.events = state.events.slice(-200);

  return res.status(201).json({
    recorded: event,
    counts: state.counts,
    insideNow: Math.max(0, state.counts.entered - state.counts.left),
  });
};
