// one endpoint: /api/via?a=config|market|search|token|chart|quote|swap|rpc|record|fills|brokers|broker|holders|tx
const L = require("./_lib"), T = require("../assets/js/tx.js");
function send(res, code, body, age){ res.statusCode = code; res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("cache-control", age ? "public, max-age=0, must-revalidate" : "no-store"); if (age) res.setHeader("vercel-cdn-cache-control", "max-age=" + age + ", stale-while-revalidate=" + age * 2); res.end(JSON.stringify(body)); }
const q = (req, k) => (new URL(req.url, "http://x").searchParams.get(k) || "").trim();
async function json(req){ if (req.body && typeof req.body === "object") return req.body; if (typeof req.body === "string") return JSON.parse(req.body); let s = ""; for await (const c of req) { s += c; if (s.length > 2e5) throw new Error("too big"); } return s ? JSON.parse(s) : {}; }
const bad = m => [400, { error: m }];
const A = {
  async config(){ const c = L.cfg(); return [200, { vault: c.vault, tag: L.TAG, mint: c.mint, bps: L.BPS, rentMin: L.RENT_MIN, everyMin: L.EVERY_MIN, payouts: !!(c.vault && c.mint && c.vaultKey && c.cron), store: !!c.store, rpc: c.rpcs.length > 1 ? "public" : "own", sol: await L.solPrice() }, 30]; },
  async market(){ return [200, { tokens: await L.trending(), sol: await L.solPrice() }, 30]; },
  async search(req){ const s = q(req, "q"); if (!s) return bad("search needs q"); return [200, { tokens: await L.search(s) }, 30]; },
  async token(req){ const m = q(req, "m"); if (!T.isAddr(m)) return bad("that isn't a coin address"); const t = (await L.tokens([m]))[m]; return t ? [200, t, 30] : [404, { error: "jupiter doesn't know that coin" }]; },
  async chart(req){ const m = q(req, "m"), tf = q(req, "tf") || "1d"; if (!T.isAddr(m)) return bad("that isn't a coin address"); if (!L.TFS[tf]) return bad("tf is 1h, 1d, 7d or 30d"); return [200, await L.chart(m, tf), tf === "1h" ? 20 : 60]; },
  async quote(req){ const u = new URL(req.url, "http://x").searchParams; return [200, await L.quote(Object.fromEntries(u)), 0]; },
  async swap(req){ if (req.method !== "POST") return bad("post the quote"); return [200, await L.swapix(await json(req)), 0]; },
  async rpc(req){ if (req.method !== "POST") return bad("post a json-rpc call"); const b = await json(req); return [200, { result: await L.relay(b) }, 0]; },
  async fills(req){ const r = await L.record(); const who = q(req, "w"), lim = Math.min(200, parseInt(q(req, "n"), 10) || 60);
    let f = r.fills; if (who) { if (!T.isAddr(who)) return bad("that isn't an address"); f = f.filter(x => x.broker === who || x.trader === who); }
    return [200, { live: r.live, partial: !!r.partial, total: r.fills.length, fills: f.slice(0, lim) }, 10]; },
  async brokers(req){ const r = await L.record(), p = q(req, "p") || "all", since = p === "24h" ? Date.now() - 864e5 : p === "7d" ? Date.now() - 7 * 864e5 : 0;
    return [200, { live: r.live, period: p, onRecord: r.fills.length, brokers: L.board(r.fills, since).slice(0, 100) }, 15]; },
  async broker(req){ const w = q(req, "w"); if (!T.isAddr(w)) return bad("that isn't an address"); const r = await L.record(); const mine = r.fills.filter(f => f.broker === w);
    const b = L.board(mine, 0)[0] || { broker: w, fills: 0, volume: 0, earned: 0, traders: 0, last: 0 }; const all = L.board(r.fills, 0), rank = all.findIndex(x => x.broker === w);
    return [200, Object.assign(b, { rank: rank >= 0 ? rank + 1 : null, of: all.length, recent: mine.slice(0, 20), live: r.live }), 10]; },
  async holders(){ const c = L.cfg(), r = await L.record(), v = await L.vaultInfo().catch(() => null); const t = c.mint ? (await L.tokens([c.mint]))[c.mint] || null : null;
    const pending = v ? Math.max(0, v.balance - L.RESERVE) : null, fees = r.fills.reduce((a, f) => a + f.holdersFee, 0);
    return [200, { live: r.live, mint: c.mint, token: t, vault: c.vault, balance: v ? v.balance : null, pending, payoutsOn: !!(c.vault && c.mint && c.vaultKey && c.cron), everyMin: L.EVERY_MIN, minPot: L.MIN_POT, feesOnRecord: Math.round(fees * 1e9) / 1e9, payouts: r.payouts.slice(0, 60) }, 15]; },
  async tx(req){ const s = q(req, "s"); if (!/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(s)) return bad("that isn't a transaction signature"); const r = await L.lookup(s); return r ? [200, r, 60] : [404, { error: "solana doesn't have that transaction (yet)" }]; },
};
module.exports = async (req, res) => { const a = A[q(req, "a")]; if (!a) return send(res, 400, { error: "unknown action" });
  try { const [code, b, age] = await a(req); send(res, code, b, code === 200 ? age : 0); } catch (e) { send(res, e.status === 400 ? 400 : 502, { error: (e && e.message) || "unavailable right now", rpc: e.rpc || undefined }); } };
