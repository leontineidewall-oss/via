// via · the server: a relay to Solana and Jupiter, and the record read straight from the chain.
// Every fill through via pays its fees in the same transaction, tagged with a memo. The vault's history is the record:
// no database is needed (Upstash, if set, only keeps a longer history).
const crypto = require("crypto");
const T = require("../assets/js/tx.js");
const WSOL = "So11111111111111111111111111111111111111112";
const BPS = { broker: 50, holders: 50 }, RENT_MIN = 890880, EVERY_MIN = 5;
// every via trade sends 0 lamports to this public tag, so its history is the record even before the holders' vault exists
const TAG = T.b58e(crypto.createHash("sha256").update("via:record:v1").digest());
const JUP = "https://lite-api.jup.ag";

function cfg(){ const e = process.env; return {
  rpcs: e.RPC_URL ? [e.RPC_URL] : ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"],
  store: (e.UPSTASH_REDIS_REST_URL || e.KV_REST_API_URL) && (e.UPSTASH_REDIS_REST_TOKEN || e.KV_REST_API_TOKEN) ? { url: e.UPSTASH_REDIS_REST_URL || e.KV_REST_API_URL, token: e.UPSTASH_REDIS_REST_TOKEN || e.KV_REST_API_TOKEN } : null,
  vault: T.isAddr(e.VIA_VAULT) ? e.VIA_VAULT : null, mint: T.isAddr(e.VIA_MINT) ? e.VIA_MINT : null, vaultKey: e.VIA_VAULT_KEY || null, cron: e.CRON_SECRET || null }; }
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function http(url, o, ms){ const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms || 9000);
  try { const r = await fetch(url, Object.assign({ signal: ctl.signal, headers: { accept: "application/json", "content-type": "application/json" } }, o || {})); const j = await r.json().catch(() => null);
    if (!r.ok) { const e = new Error((j && (j.error || j.message)) || "http " + r.status); e.status = r.status; throw e; } return j; } finally { clearTimeout(to); } }
let rid = 0; const refused = (st, m) => st === 401 || st === 403 || /blocked|personal token|forbidden|not allowed/i.test(m || "");
async function rpc(method, params){ let last;
  for (const url of cfg().rpcs) for (let i = 0; i < 3; i++) {
    try { const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rid, method, params }) }); const j = await r.json().catch(() => ({}));
      if (refused(r.status, j.error && j.error.message)) { last = new Error("this rpc refused " + method); break; } if (r.status === 429 || r.status >= 500) throw new Error("the rpc is busy");
      if (j.error) { const e = new Error(j.error.message || "rpc error"); e.rpc = j.error; throw e; } return j.result;
    } catch (e) { last = e; if (e.rpc) throw e; await sleep(250 * (i + 1)); } }
  throw last || new Error("can't reach solana right now"); }
const memo = new Map();
async function cached(k, ms, fn){ const m = memo.get(k); if (m && Date.now() - m.t < ms) return m.v; if (m && m.p) return m.p; const p = fn(); memo.set(k, Object.assign(m || {}, { p }));
  try { const v = await p; memo.set(k, { t: Date.now(), v }); return v; } catch (e) { if (m && m.v !== undefined) { memo.set(k, m); delete m.p; return m.v; } memo.delete(k); throw e; } }

// ---------------------------------------------------------------- the store (optional)
const mem = new Map();
async function cmd(args){ const s = cfg().store; if (!s) { const [c, k, v, ...o] = args; if (c === "GET") return mem.has(k) ? mem.get(k) : null; if (c === "SET") { if (o.includes("NX") && mem.has(k)) return null; mem.set(k, v); return "OK"; } if (c === "DEL") { mem.delete(k); return 1; } return null; }
  const r = await fetch(s.url, { method: "POST", headers: { authorization: "Bearer " + s.token, "content-type": "application/json" }, body: JSON.stringify(args) }); const j = await r.json(); if (j.error) throw new Error("store: " + j.error); return j.result; }
const sget = async (k, d) => { try { const v = await cmd(["GET", k]); if (v == null) return d; return JSON.parse(v); } catch (e) { return d; } };
const sset = (k, v) => cmd(["SET", k, JSON.stringify(v)]).catch(() => null);

// ---------------------------------------------------------------- the relay: only what a wallet needs
const RELAY = new Set(["getLatestBlockhash", "getMultipleAccounts", "getAccountInfo", "getBalance", "sendTransaction", "simulateTransaction", "getSignatureStatuses", "getTokenAccountsByOwner", "getSlot", "getEpochInfo", "getRecentPerformanceSamples", "getRecentPrioritizationFees"]);
async function relay(body){ if (!body || !RELAY.has(body.method)) { const e = new Error("the relay doesn't do " + String(body && body.method).slice(0, 40)); e.status = 400; throw e; }
  return rpc(body.method, Array.isArray(body.params) ? body.params : []); }

// ---------------------------------------------------------------- jupiter
const tok = t => t && t.id ? { mint: t.id, sym: String(t.symbol || "?").replace(/^\$+/, "").slice(0, 14), name: String(t.name || "").slice(0, 48), icon: /^https:\/\//.test(t.icon || "") ? t.icon : null, dec: t.decimals, price: t.usdPrice != null ? +t.usdPrice : null, mcap: t.mcap || null, liq: t.liquidity || null,
  holders: t.holderCount || null, organic: t.organicScore != null ? Math.round(t.organicScore) : null, verified: !!t.isVerified || (t.tags || []).includes("verified"), ch1h: t.stats1h ? t.stats1h.priceChange : null, ch24h: t.stats24h ? t.stats24h.priceChange : null,
  vol24: t.stats24h ? Math.round((t.stats24h.buyVolume || 0) + (t.stats24h.sellVolume || 0)) : null, audit: t.audit ? { mintOff: t.audit.mintAuthorityDisabled, freezeOff: t.audit.freezeAuthorityDisabled, top10: t.audit.topHoldersPercentage != null ? +t.audit.topHoldersPercentage : null, dev: t.audit.devBalancePercentage != null ? +t.audit.devBalancePercentage : null } : null,
  launchpad: t.launchpad || null, tags: (t.tags || []).slice(0, 6) } : null;
const STABLE = new Set(["EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", WSOL]);
async function search(q){ q = String(q || "").trim().slice(0, 64); if (!q) return []; return cached("s:" + q.toLowerCase(), 30e3, async () => (await http(JUP + "/tokens/v2/search?query=" + encodeURIComponent(q))).slice(0, 20).map(tok).filter(Boolean)); }
async function tokens(mints){ mints = [...new Set(mints.filter(T.isAddr))]; const out = {}; for (let i = 0; i < mints.length; i += 50) { const part = mints.slice(i, i + 50), k = "t:" + part.join(",");
    const list = await cached(k, 60e3, async () => (await http(JUP + "/tokens/v2/search?query=" + part.join(","))).map(tok).filter(Boolean)).catch(() => []); list.forEach(t => { out[t.mint] = t; }); } return out; }
async function trending(){ return cached("trending", 45e3, async () => { const lists = await Promise.all(["toptrending/1h", "toptraded/1h"].map(p => http(JUP + "/tokens/v2/" + p + "?limit=60").catch(() => [])));
  const by = new Map(); lists.flat().forEach(t => { if (t && t.id && !by.has(t.id) && !STABLE.has(t.id)) by.set(t.id, t); }); const out = [...by.values()].map(tok).filter(t => t && (t.liq || 0) >= 20000).slice(0, 40);
  if (!out.length) throw new Error("can't read the market right now"); return out; }); }
async function solPrice(){ return cached("sol", 30e3, async () => { const j = await http(JUP + "/price/v3?ids=" + WSOL, null, 5000); return +j[WSOL].usdPrice || null; }).catch(() => null); }
const QK = ["inputMint", "outputMint", "amount", "slippageBps"];
async function quote(p){ for (const k of QK) if (!p[k]) { const e = new Error("a quote needs " + k); e.status = 400; throw e; } if (!T.isAddr(p.inputMint) || !T.isAddr(p.outputMint) || !/^\d{1,20}$/.test(p.amount)) { const e = new Error("that quote doesn't make sense"); e.status = 400; throw e; }
  const s = Math.max(10, Math.min(3000, parseInt(p.slippageBps, 10) || 100));
  return http(JUP + "/swap/v1/quote?inputMint=" + p.inputMint + "&outputMint=" + p.outputMint + "&amount=" + p.amount + "&slippageBps=" + s + "&maxAccounts=48&restrictIntermediateTokens=true"); }
async function swapix(b){ if (!b || !b.quoteResponse || !T.isAddr(b.userPublicKey)) { const e = new Error("a swap needs a quote and a wallet"); e.status = 400; throw e; }
  return http(JUP + "/swap/v1/swap-instructions", { method: "POST", body: JSON.stringify({ quoteResponse: b.quoteResponse, userPublicKey: b.userPublicKey, wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true, prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 1500000, priorityLevel: "high" } } }) }, 15000); }

// ---------------------------------------------------------------- charts: GeckoTerminal's public OHLCV for the coin's deepest pool
const GT = "https://api.geckoterminal.com/api/v2/networks/solana";
const TFS = { "1h": ["minute", 1, 60], "1d": ["minute", 15, 96], "7d": ["hour", 1, 168], "30d": ["hour", 4, 180] };
async function chart(mint, tf){ const T0 = TFS[tf] || TFS["1d"];
  const pool = await cached("pool:" + mint, 600e3, async () => { const j = await http(GT + "/tokens/" + mint + "/pools?page=1");
    const ps = (j.data || []).map(p => ({ address: p.attributes.address, liq: +p.attributes.reserve_in_usd || 0, name: String(p.attributes.name || "").slice(0, 40), dex: p.relationships && p.relationships.dex && p.relationships.dex.data ? p.relationships.dex.data.id : null })).sort((a, b) => b.liq - a.liq); return ps[0] || null; });
  if (!pool) return { pool: null, tf, candles: [] };
  const j = await cached("ohlcv:" + pool.address + ":" + mint + ":" + tf, 30e3, () => http(GT + "/pools/" + pool.address + "/ohlcv/" + T0[0] + "?aggregate=" + T0[1] + "&limit=" + T0[2] + "&currency=usd&token=" + mint));
  const list = ((j.data && j.data.attributes && j.data.attributes.ohlcv_list) || []).map(r => ({ t: +r[0], o: +r[1], h: +r[2], l: +r[3], c: +r[4], v: +r[5] })).filter(c => c.t && c.c > 0).sort((a, b) => a.t - b.t);
  return { pool, tf, candles: list }; }

// ---------------------------------------------------------------- the record: the vault's own history
const memoOf = tx => { const ixs = (tx.transaction.message.instructions || []); for (const ix of ixs) if ((ix.program === "spl-memo" || ix.programId === T.MEMO) && typeof ix.parsed === "string") return ix.parsed;
  for (const l of (tx.meta && tx.meta.logMessages) || []) { const m = l.match(/Memo \(len \d+\): "(.*)"$/); if (m) return m[1].replace(/\\"/g, '"'); } return null; };
const keyOf = k => typeof k === "string" ? k : k.pubkey;
function read(tx, sig, vault){
  if (!tx || !tx.meta || tx.meta.err) return null; const m = memoOf(tx); if (!m || !/^via:/.test(m)) return null;
  const keys = tx.transaction.message.accountKeys.map(keyOf), ixs = tx.transaction.message.instructions || [];
  const xfers = ixs.filter(ix => ix.program === "system" && ix.parsed && ix.parsed.type === "transfer").map(ix => ({ from: ix.parsed.info.source, to: ix.parsed.info.destination, l: +ix.parsed.info.lamports }));
  const t = tx.blockTime || null, slot = tx.slot || null;
  if (/^via:payout/.test(m)) { const out = xfers.filter(x => x.from === vault); return out.length ? { kind: "payout", sig, t, slot, total: out.reduce((a, x) => a + x.l, 0), n: out.length } : null; }
  const f = m.match(/^via:fill:([1-9A-HJ-NP-Za-km-z]{32,44}|direct)$/); if (!f) return null; const trader = keys[0], broker = f[1] === "direct" ? null : f[1];
  const holders = vault ? xfers.filter(x => x.from === trader && x.to === vault).reduce((a, x) => a + x.l, 0) : 0; if (!holders && !keys.includes(TAG)) return null;
  const brokerFee = broker ? xfers.filter(x => x.from === trader && x.to === broker).reduce((a, x) => a + x.l, 0) : 0;
  const d = {}; const add = (b, k) => { if (b.owner !== trader || b.mint === WSOL) return; d[b.mint] = (d[b.mint] || 0) + k * (+b.uiTokenAmount.uiAmountString || 0); };
  (tx.meta.preTokenBalances || []).forEach(b => add(b, -1)); (tx.meta.postTokenBalances || []).forEach(b => add(b, 1));
  const best = Object.entries(d).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  const solMove = tx.meta.preBalances && tx.meta.postBalances ? Math.abs(tx.meta.postBalances[0] - tx.meta.preBalances[0] + (tx.meta.fee || 0)) - holders - brokerFee : 0;
  const size = holders ? holders * 1e4 / BPS.holders : brokerFee ? brokerFee * 1e4 / BPS.broker : Math.max(0, solMove);
  return { kind: "fill", sig, t, slot, trader, broker, side: best && best[1] < 0 ? "sell" : "buy", mint: best ? best[0] : null, amount: best ? Math.abs(best[1]) : null,
    size: Math.round(size) / 1e9, brokerFee: brokerFee / 1e9, holdersFee: holders / 1e9 };
}
const getTx = sig => rpc("getTransaction", [sig, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }]);
async function pool(items, n, fn){ const out = new Array(items.length); let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = undefined; } } })); return out; }
async function scanOne(addr, key, vault){ const st = await sget(key, { list: [], top: null }); let sigs = await rpc("getSignaturesForAddress", [addr, Object.assign({ limit: 120, commitment: "confirmed" }, st.top ? { until: st.top } : {})]);
  sigs = sigs.filter(s => !s.err); const got = await pool(sigs.map(s => s.signature), 5, async s => read(await getTx(s), s, vault)); const missed = got.filter(x => x === undefined).length, fresh = got.filter(Boolean);
  const list = fresh.concat(st.list).slice(0, 3000); if (!missed) await sset(key, { list, top: sigs.length ? sigs[0].signature : st.top }); return { list, missed }; }
async function record(){ const v = cfg().vault;
  return cached("record", 15e3, async () => {
    const parts = await Promise.all([scanOne(TAG, "via:rec:tag", v)].concat(v ? [scanOne(v, "via:rec:" + v, v)] : []));
    const seen = new Set(), list = []; parts.flatMap(p => p.list).sort((a, b) => (b.slot || 0) - (a.slot || 0)).forEach(x => { if (!seen.has(x.sig)) { seen.add(x.sig); list.push(x); } });
    const names = await tokens(list.filter(x => x.kind === "fill").slice(0, 300).map(x => x.mint).filter(Boolean));
    const fills = list.filter(x => x.kind === "fill").map(x => Object.assign({}, x, { sym: names[x.mint] ? names[x.mint].sym : null }));
    return { fills, payouts: list.filter(x => x.kind === "payout"), live: true, partial: parts.some(p => p.missed > 0) };
  }); }
function board(fills, since){ const by = new Map(); fills.forEach(f => { if (!f.broker || (since && (f.t || 0) * 1000 < since)) return; const o = by.get(f.broker) || { broker: f.broker, fills: 0, volume: 0, earned: 0, traders: new Set(), last: 0 };
  o.fills++; o.volume += f.size; o.earned += f.brokerFee; o.traders.add(f.trader); o.last = Math.max(o.last, f.t || 0); by.set(f.broker, o); });
  return [...by.values()].map(o => Object.assign(o, { traders: o.traders.size, volume: Math.round(o.volume * 1e4) / 1e4, earned: Math.round(o.earned * 1e9) / 1e9 })).sort((a, b) => b.earned - a.earned || b.fills - a.fills); }
async function lookup(sig){ const c = cfg(); const tx = await getTx(sig); if (!tx) return null; const r = read(tx, sig, c.vault);
  if (r && r.mint) { const n = await tokens([r.mint]); r.sym = n[r.mint] ? n[r.mint].sym : null; } return { found: true, via: r, t: tx.blockTime, slot: tx.slot, ok: !tx.meta.err }; }

// ---------------------------------------------------------------- holders: every 5 minutes the vault pays $VIA holders, pro rata
const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", TOKEN22 = "TokenzQdBNbLqP5VEhdkAS6EnH9qMBmmUhZq9YG8Bgnjx";
function onCurve(b32){ const P = 2n ** 255n - 19n, md = a => ((a % P) + P) % P, pw = (b, e) => { let r = 1n; b = md(b); while (e > 0n) { if (e & 1n) r = r * b % P; b = b * b % P; e >>= 1n; } return r; };
  const D = md(-121665n * pw(121666n, P - 2n)); let y = 0n; for (let i = 31; i >= 0; i--) y = y * 256n + BigInt(b32[i]); y &= (1n << 255n) - 1n; if (y >= P) return false;
  const u = md(y * y - 1n), v = md(D * y * y + 1n), x = md(u * pw(v, 3n) * pw(u * pw(v, 7n), (P - 5n) / 8n)), vx2 = md(v * x * x); return vx2 === u || vx2 === md(-u); }
async function holderList(mint){ const lists = await Promise.all([[TOKEN, [{ dataSize: 165 }, { memcmp: { offset: 0, bytes: mint } }]], [TOKEN22, [{ memcmp: { offset: 0, bytes: mint } }]]].map(([p, f]) => rpc("getProgramAccounts", [p, { encoding: "jsonParsed", filters: f }]).catch(() => [])));
  const by = new Map(); lists.flat().forEach(a => { const i = a.account && a.account.data && a.account.data.parsed && a.account.data.parsed.info; if (!i || i.mint !== mint) return; const amt = +i.tokenAmount.amount; if (amt > 0) by.set(i.owner, (by.get(i.owner) || 0) + amt); });
  return [...by.entries()].filter(([o]) => onCurve(T.key(o))).sort((a, b) => b[1] - a[1]); }
function keyFrom(s){ s = String(s).trim(); const b = s[0] === "[" ? Uint8Array.from(JSON.parse(s)) : T.b58d(s); if (b.length !== 64 && b.length !== 32) throw new Error("VIA_VAULT_KEY isn't a solana secret key");
  const priv = crypto.createPrivateKey({ key: Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(b.subarray(0, 32))]), format: "der", type: "pkcs8" });
  const pub = T.b58e(crypto.createPublicKey(priv).export({ format: "der", type: "spki" }).subarray(-32)); return { priv, pub }; }
const RESERVE = 3e6, MIN_POT = 1e7, MAX_PAY = 400, PER_TX = 18;
async function payout(){ const c = cfg(); if (!c.vault || !c.mint || !c.vaultKey) return { ok: false, why: "payouts need VIA_VAULT, VIA_MINT and VIA_VAULT_KEY" };
  const k = keyFrom(c.vaultKey); if (k.pub !== c.vault) return { ok: false, why: "VIA_VAULT_KEY doesn't belong to VIA_VAULT" };
  const slot = Math.floor(Date.now() / (EVERY_MIN * 60e3)); if ((await cmd(["SET", "via:pay:" + slot, "1", "NX", "EX", 900])) !== "OK") return { ok: false, why: "this round already ran" };
  const bal = (await rpc("getBalance", [c.vault, { commitment: "confirmed" }])).value, pot = bal - RESERVE; if (pot < MIN_POT) return { ok: true, paid: 0, why: "the pot is under 0.01 SOL, it rolls to the next round", pot: Math.max(0, pot) };
  const hs = (await holderList(c.mint)).filter(([o]) => o !== c.vault).slice(0, MAX_PAY); if (!hs.length) return { ok: true, paid: 0, why: "no holders to pay yet" };
  const sum = hs.reduce((a, h) => a + h[1], 0); let pays = hs.map(([o, a]) => [o, Math.floor(pot * a / sum)]).filter(p => p[1] >= 5000);
  const accts = []; for (let i = 0; i < pays.length; i += 100) accts.push(...(await rpc("getMultipleAccounts", [pays.slice(i, i + 100).map(p => p[0]), { encoding: "base64", dataSlice: { offset: 0, length: 0 } }])).value);
  pays = pays.filter((p, i) => (accts[i] && accts[i].lamports > 0) || p[1] >= RENT_MIN); if (!pays.length) return { ok: true, paid: 0, why: "every share is too small this round" };
  const sigs = []; let paid = 0;
  for (let i = 0; i < pays.length; i += PER_TX) { const part = pays.slice(i, i + PER_TX), bh = (await rpc("getLatestBlockhash", [{ commitment: "confirmed" }])).value.blockhash;
    const msg = T.legacy(c.vault, part.map(([o, l]) => T.transfer(c.vault, o, l)).concat([T.memo("via:payout:" + slot)]), bh);
    const raw = T.wrap(msg, [crypto.sign(null, Buffer.from(msg), k.priv)]); try { sigs.push(await rpc("sendTransaction", [T.b64e(raw), { encoding: "base64", maxRetries: 3 }])); paid += part.reduce((a, p) => a + p[1], 0); } catch (e) { sigs.push("failed: " + e.message); } }
  memo.delete("record"); return { ok: true, paid, holders: pays.length, sigs }; }

async function vaultInfo(){ const c = cfg(); if (!c.vault) return null; return cached("vault", 20e3, async () => ({ balance: (await rpc("getBalance", [c.vault, { commitment: "confirmed" }])).value })); }
module.exports = { chart, TFS, TAG, cfg, rpc, relay, http, search, tokens, trending, solPrice, quote, swapix, record, board, lookup, read, payout, holderList, keyFrom, vaultInfo, onCurve, memo, BPS, RENT_MIN, EVERY_MIN, RESERVE, MIN_POT, WSOL };
