// via · trade: pick a coin, see the route and the split, sign once
(function(){
const V = VIA, X = ViaTx, $ = V.$, $$ = V.$$; V.boot("trade");
const u = new URL(location.href), fromPath = (location.pathname.match(/^\/v\/([1-9A-HJ-NP-Za-km-z]{32,44})/) || [])[1], fromQ = u.searchParams.get("via");
let broker = [fromPath, fromQ].find(V.isAddr) || null; if (broker) V.store.set("broker", broker); else broker = V.isAddr(V.store.get("broker")) ? V.store.get("broker") : null;
let CF = null; V.config().then(c => { CF = c; paintVia(); }).catch(() => {});
let coin = null, side = "buy", slip = 300, list = [], bal = { sol: null, tok: null, raw: 0n }, q = null, qt = 0, busy = false;
const ic = t => t.icon ? '<img class="ico" src="' + V.esc(t.icon) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement(\'span\'),{className:\'ico\',textContent:\'' + V.esc((t.sym || "?").slice(0, 2)) + '\'}))">' : '<span class="ico">' + V.esc((t.sym || "?").slice(0, 2)) + "</span>";
function paintVia(){ const el = $("#vb"); if (broker && broker !== V.addr) { el.className = "via-bar"; el.innerHTML = '<i class="dot"></i><span>via <b>' + V.short(broker, 5) + '</b> · they get 0.5%</span><button class="btn sm" id="nov" style="margin-left:auto">trade direct</button>'; $("#nov").onclick = () => { broker = null; V.store.set("broker", null); paintVia(); preview(); }; }
  else { el.className = "via-bar direct"; el.innerHTML = '<span class="dim">trading direct · ' + (CF && !CF.vault ? "no via fee" : "0.5% to holders") + '</span><a class="btn sm" href="/broker" style="margin-left:auto">get your link</a>'; } }
// ---------------------------------------------------------------- the list
function paintList(ts){ list = ts; $("#list").innerHTML = ts.length ? ts.map(t => '<div class="it' + (coin && coin.mint === t.mint ? " on" : "") + '" data-m="' + t.mint + '">' + ic(t) + '<div><div class="s">$' + V.esc(t.sym) + '</div><div class="n">' + V.esc(t.name) + '</div></div><div class="p">' + V.usd(t.price) + '<br><span class="' + ((t.ch24h || 0) >= 0 ? "buy" : "sell") + '">' + V.pct(t.ch24h, 1) + "</span></div></div>").join("") : '<div class="empty">nothing found</div>'; }
$("#list").addEventListener("click", e => { const it = e.target.closest(".it"); if (!it) return; const t = list.find(x => x.mint === it.dataset.m); if (t) pick(t); });
let st; $("#q").addEventListener("input", e => { clearTimeout(st); const v = e.target.value.trim(); st = setTimeout(async () => { if (!v) return market(); const r = await V.api("search", "q=" + encodeURIComponent(v)); paintList(r.error ? [] : r.tokens); if (V.isAddr(v) && r.tokens && r.tokens[0]) pick(r.tokens[0]); }, 280); });
async function market(){ const m = await V.api("market"); if (m.error) { $("#list").innerHTML = '<div class="empty">' + V.esc(m.error) + "</div>"; return []; } paintList(m.tokens); return m.tokens; }
// ---------------------------------------------------------------- the coin
const flag = (ok, t) => '<span class="flag ' + (ok == null ? "" : ok ? "ok" : "bad") + '">' + t + "</span>";
function paintCoin(){ const t = coin, a = t.audit || {}; $("#coin").innerHTML = '<div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">' + ic(t).replace('class="ico"', 'class="ico" style="width:48px;height:48px"') + '<div><h1 style="font-size:38px">$' + V.esc(t.sym) + '</h1><div class="dim" style="font-size:13px">' + V.esc(t.name) + (t.verified ? ' · <span class="y">verified on Jupiter</span>' : "") + '</div></div><div style="margin-left:auto;text-align:right"><div class="big" style="font-size:34px">' + V.usd(t.price) + '</div><div class="' + ((t.ch24h || 0) >= 0 ? "buy" : "sell") + '" style="font:400 13px var(--mo)">' + V.pct(t.ch24h) + " 24h · " + V.pct(t.ch1h) + " 1h</div></div></div>"
  + '<div class="grid g4" style="margin-top:20px">' + [["market cap", V.usd(t.mcap)], ["liquidity", V.usd(t.liq)], ["24h volume", V.usd(t.vol24)], ["holders", V.num(t.holders, 0)]].map(([k, v]) => '<div class="stat"><div class="k">' + k + '</div><div class="v" style="font-size:22px">' + v + "</div></div>").join("") + "</div>"
  + '<div class="flags" style="margin-top:18px">' + flag(a.mintOff, a.mintOff ? "mint off" : a.mintOff === false ? "mint still on" : "mint —") + flag(a.freezeOff, a.freezeOff ? "freeze off" : a.freezeOff === false ? "can freeze" : "freeze —") + flag(a.top10 == null ? null : a.top10 < 30, "top 10 hold " + (a.top10 == null ? "—" : V.num(a.top10, 1) + "%")) + flag(t.organic == null ? null : t.organic >= 50, "organic score " + (t.organic == null ? "—" : t.organic)) + (t.launchpad ? flag(null, V.esc(t.launchpad)) : "") + "</div>"
  + '<div class="kv" style="margin-top:14px"><span>mint</span><span><u data-copy="' + t.mint + '" style="cursor:pointer">' + V.short(t.mint, 6) + '</u> · <a href="' + V.scan("token", t.mint) + '" target="_blank" rel="noopener">solscan ↗</a></span></div>'; }
// ---------------------------------------------------------------- the chart
let tf = "1d", CH = null, cq = 0, POOL = null; const chartEl = $("#cbox");
async function chart(){ if (!coin) return; if (!CH) CH = ViaChart.mount(chartEl, { source: () => POOL ? "deepest pool " + V.esc(POOL.name || "") + " · GeckoTerminal" : "GeckoTerminal" }); const my = ++cq; chartEl.classList.add("busy");
  const r = await V.api("chart", "m=" + coin.mint + "&tf=" + tf); if (my !== cq) return; chartEl.classList.remove("busy"); POOL = r.pool || null;
  const none = r.error || !r.candles || r.candles.length < 2; $("#cnone").hidden = !none; $("#cnone").textContent = r.error ? "can't read the chart right now" : "no chart for this coin yet"; CH.set(none ? [] : r.candles); }
$("#tf").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; tf = b.dataset.tf; $$("#tf button").forEach(x => x.classList.toggle("on", x === b)); chart(); });
$("#cm").addEventListener("click", e => { const b = e.target.closest("button"); if (!b || !CH) return; $$("#cm button").forEach(x => x.classList.toggle("on", x === b)); CH.mode(b.dataset.m); });
setInterval(() => { if (!document.hidden && coin) chart(); }, 60000);
// keys: b buy, s sell, / search, esc clears
addEventListener("keydown", e => { if (e.target.closest("input,textarea") || e.metaKey || e.ctrlKey || e.altKey) { if (e.key === "Escape") e.target.blur(); return; } const k = e.key.toLowerCase();
  if (k === "b" || k === "s") { const b = $('#side [data-s="' + (k === "b" ? "buy" : "sell") + '"]'); if (b) b.click(); $("#amt").focus(); e.preventDefault(); } else if (k === "/") { e.preventDefault(); $("#q").focus(); } });
async function pick(t){ coin = t; chart(); history.replaceState(null, "", (fromPath ? location.pathname : "/trade") + "?m=" + t.mint); $$("#list .it").forEach(e => e.classList.toggle("on", e.dataset.m === t.mint)); paintCoin(); $("#rc").innerHTML = ""; await wallet(); preview(); }
// ---------------------------------------------------------------- the ticket
function chips(){ $("#al").textContent = side === "buy" ? "You spend (SOL)" : "You sell ($" + (coin ? coin.sym : "coin") + ")"; $("#ac").innerHTML = side === "buy" ? ["0.05", "0.1", "0.5", "1"].map(v => '<button data-v="' + v + '">' + v + "</button>").join("") + '<button data-v="max">max</button>' : ["25", "50", "100"].map(v => '<button data-p="' + v + '">' + v + "%</button>").join(""); }
$("#ac").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const a = $("#amt");
  if (b.dataset.v === "max") { if (bal.sol == null) return V.toast("connect first"); a.value = Math.max(0, (bal.sol - 15e6) / 1e9).toFixed(4); } else if (b.dataset.v) a.value = b.dataset.v;
  else { if (!bal.tok) return V.toast("you don't hold this coin"); a.value = b.dataset.p === "100" ? bal.tok : String(+(bal.tok * b.dataset.p / 100).toFixed(Math.min(6, coin.dec || 6))); a.dataset.all = b.dataset.p === "100" ? "1" : ""; } preview(); });
$("#side").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; side = b.dataset.s; $$("#side button").forEach(x => x.classList.toggle("on", x === b)); $("#amt").value = ""; chips(); preview(); });
$("#sl").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; slip = +b.dataset.v; $$("#sl button").forEach(x => x.classList.toggle("on", x === b)); preview(); });
$("#amt").addEventListener("input", () => { $("#amt").dataset.all = ""; preview(); });
const rawAmount = () => { const v = parseFloat($("#amt").value); if (!(v > 0) || !coin) return 0; if (side === "buy") return Math.floor(v * 1e9); if ($("#amt").dataset.all === "1" && bal.raw) return bal.raw; return BigInt(Math.floor(v * Math.pow(10, coin.dec || 6))); };
const kv = (k, v, c) => '<div class="kv"><span>' + k + '</span><span class="' + (c || "") + '">' + v + "</span></div>";
let pt; function preview(){ clearTimeout(pt); paintGo(); const amt = rawAmount(); if (!amt || !coin) { $("#bd").innerHTML = ""; q = null; return; } pt = setTimeout(async () => { const my = ++qt, b = broker && broker !== V.addr ? broker : null;
  const cf = await V.config().catch(() => ({})), fees = side === "buy" ? V.split(amt, b, cf.vault) : null, swapIn = side === "buy" ? amt - fees.broker - fees.holders : amt;
  $("#bd").innerHTML = '<div class="dim" style="font:400 12px var(--mo)">asking Jupiter…</div>'; const t0 = performance.now();
  const r = await V.api("quote", new URLSearchParams({ inputMint: side === "buy" ? V.WSOL : coin.mint, outputMint: side === "buy" ? coin.mint : V.WSOL, amount: String(swapIn), slippageBps: String(slip) }).toString()); if (my !== qt) return;
  if (r.error) { q = null; $("#bd").innerHTML = '<div class="sell" style="font:400 12px var(--mo)">' + V.esc(/route/i.test(r.error) ? "jupiter has no route for this amount right now" : r.error) + "</div>"; paintGo(); return; } q = r;
  const dec = coin.dec || 6, f = side === "buy" ? fees : V.split(+r.otherAmountThreshold, b, cf.vault), route = (r.routePlan || []).map(p => p.swapInfo && p.swapInfo.label).filter(Boolean).join(" → ") || "—";
  $("#bd").innerHTML = (side === "buy" ? kv("you pay", V.sol(amt / 1e9)) + kv("into the swap", V.sol(swapIn / 1e9)) + kv("you get about", V.num(+r.outAmount / Math.pow(10, dec), 4) + " $" + V.esc(coin.sym)) + kv("at least", V.num(+r.otherAmountThreshold / Math.pow(10, dec), 4) + " $" + V.esc(coin.sym))
      : kv("you sell", V.num(Number(amt) / Math.pow(10, dec), 4) + " $" + V.esc(coin.sym)) + kv("you get about", V.sol((+r.outAmount - f.broker - f.holders) / 1e9)) + kv("at least", V.sol((+r.otherAmountThreshold - f.broker - f.holders) / 1e9)))
    + (b ? kv("broker " + V.short(b), "+" + V.sol(f.broker / 1e9), "y") : "") + (cf.vault ? kv("holders' vault", "+" + V.sol(f.holders / 1e9), "y") : kv("holders' share", "starts when $VIA is live", "dim")) + kv("price impact", V.num(+r.priceImpactPct * 100, 3) + "%") + kv("route", V.esc(route)) + kv("quoted in", Math.round(performance.now() - t0) + " ms");
  paintGo(); }, 380); }
function paintGo(){ const g = $("#go"); if (busy) return; if (!V.addr) { g.textContent = "Connect to trade"; g.disabled = false; return; } if (!coin) { g.textContent = "Pick a coin"; g.disabled = true; return; }
  if (!rawAmount()) { g.textContent = "Enter an amount"; g.disabled = true; return; } g.disabled = !q; g.textContent = (side === "buy" ? "Buy $" : "Sell $") + coin.sym; }
const step = m => { $("#msg").innerHTML = m; };
$("#go").addEventListener("click", async () => { if (!V.addr) { try { await V.connect(); } catch (e) { if (e.message !== "cancelled") V.toast(e.message); } return; } if (busy || !coin) return;
  busy = true; const g = $("#go"); g.disabled = true; $("#rc").innerHTML = "";
  try { g.textContent = "Building…"; step("asking Jupiter for the route and adding the split…");
    const b = await V.buildSwap({ payer: V.addr, side, mint: coin.mint, amount: side === "buy" ? rawAmount() : String(rawAmount()), slippageBps: slip, broker: broker && broker !== V.addr ? broker : null });
    step("simulating it on Solana before you sign…"); g.textContent = "Simulating…"; const sim = await V.simulate(b.tx); if (sim.err) throw new Error(V.why(sim));
    step(V.mode === "key" ? "signing with this browser's key…" : "sign it in your wallet…"); g.textContent = "Signing…"; const signed = await V.sign(b.tx);
    step("sent. waiting for Solana to confirm…"); g.textContent = "Confirming…"; const sig = await V.send(signed);
    const d = coin.dec || 6; $("#rc").innerHTML = '<div class="receipt" style="margin-top:12px"><div class="eyebrow" style="font-size:10.5px"><b>filled</b> receipt</div>' + kv(side, side === "buy" ? V.sol(Number(rawAmount()) / 1e9) + " → $" + V.esc(coin.sym) : V.num(Number(rawAmount()) / Math.pow(10, d), 4) + " $" + V.esc(coin.sym) + " → SOL")
      + (b.fees.broker ? kv("broker " + V.short(b.broker), "+" + V.sol(b.fees.broker / 1e9), "y") : "") + (b.fees.holders ? kv("holders' vault", "+" + V.sol(b.fees.holders / 1e9), "y") : "") + kv("transaction", '<a href="' + V.scan("tx", sig) + '" target="_blank" rel="noopener">' + V.short(sig, 6) + " ↗</a>") + '<div style="display:flex;gap:8px;margin-top:12px"><a class="btn sm" href="/receipts?s=' + sig + '">Receipt</a><a class="btn sm y" href="/broker">Get your own link</a></div></div>';
    step(b.note ? '<span class="warn">' + V.esc(b.note) + "</span>" : '<span class="buy">done. everything in one transaction.</span>'); $("#amt").value = ""; q = null; $("#bd").innerHTML = ""; setTimeout(wallet, 1500); setTimeout(feed, 5000);
  } catch (e) { step('<span class="sell">' + V.esc(e.message || "it didn't go through") + "</span>" + (e.sig ? ' · <a href="' + V.scan("tx", e.sig) + '" target="_blank" rel="noopener">solscan ↗</a>' : "")); }
  busy = false; paintGo(); });
// ---------------------------------------------------------------- the wallet
async function wallet(){ const el = $("#wb"); if (!V.addr) { el.innerHTML = 'not connected. <u style="cursor:pointer" id="wc">connect or make a key</u>'; const w = $("#wc"); if (w) w.onclick = () => V.connect().catch(e => e.message !== "cancelled" && V.toast(e.message)); bal = { sol: null, tok: null, raw: 0n }; paintGo(); return; }
  try { const [s, h] = await Promise.all([V.balance(V.addr), coin ? V.holdings(V.addr) : {}]); const mine = coin && h[coin.mint]; bal = { sol: s, tok: mine ? mine.ui : 0, raw: mine ? mine.raw : 0n };
    el.innerHTML = '<div class="kv"><span>' + (V.mode === "key" ? "browser key" : V.esc(V.ext.name)) + '</span><span><u data-copy="' + V.addr + '" style="cursor:pointer">' + V.short(V.addr, 5) + "</u></span></div>" + '<div class="kv"><span>SOL</span><span>' + V.sol(s / 1e9) + "</span></div>" + (coin ? '<div class="kv"><span>$' + V.esc(coin.sym) + "</span><span>" + V.num(bal.tok, 4) + "</span></div>" : "")
      + (s === 0 ? '<p class="warn" style="font:400 12px var(--mo);margin:10px 0 0">this wallet has no SOL yet. send some to its address to trade.</p>' : "") + (V.mode === "key" ? '<a class="btn sm" href="/key" style="margin-top:12px">Manage this key</a>' : ""); }
  catch (e) { el.textContent = "can't read balances right now"; } paintGo(); }
async function feed(){ const f = await V.api("fills", "n=8"); const el = $("#feed"); if (f.error) { el.innerHTML = '<div class="empty">' + V.esc(f.error) + "</div>"; return; } if (!f.live) { el.innerHTML = '<div class="empty">the record starts when the fee vault is set.</div>'; return; } el.innerHTML = f.fills.length ? f.fills.map(x => V.fillRow(x)).join("") : '<div class="empty">no fills yet. yours can be the first.</div>'; }
document.addEventListener("via:wallet", () => { paintVia(); wallet(); preview(); });
(async () => { paintVia(); chips(); const ts = await market(); const m = u.searchParams.get("m"); let t = m && ts.find(x => x.mint === m);
  if (!t && V.isAddr(m)) { const r = await V.api("token", "m=" + m); if (!r.error) t = r; } if (!t) t = ts[0]; if (t) pick(t); feed(); })();
setInterval(() => { if (!document.hidden) feed(); }, 20000);
})();
