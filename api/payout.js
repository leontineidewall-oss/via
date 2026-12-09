// the 5-minute payout. Call it with the cron secret: Authorization: Bearer <CRON_SECRET> (Vercel cron does), or ?key=<CRON_SECRET>
const L = require("./_lib");
module.exports = async (req, res) => { const c = L.cfg(), u = new URL(req.url, "http://x"); res.setHeader("content-type", "application/json"); res.setHeader("cache-control", "no-store");
  const auth = (req.headers && req.headers.authorization) || "", k = u.searchParams.get("key") || auth.replace(/^Bearer\s+/i, "");
  if (!c.cron || k !== c.cron) { res.statusCode = 401; return res.end(JSON.stringify({ error: "not allowed" })); }
  try { const r = await L.payout(); res.statusCode = 200; res.end(JSON.stringify(r)); } catch (e) { res.statusCode = 502; res.end(JSON.stringify({ error: e.message })); } };
