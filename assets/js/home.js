// via · home: the route, the live strip, a live route explorer, the record, the log of real calls, the math, the board, a link maker
(function(){
const V = VIA, $ = V.$, $$ = V.$$; V.boot("home");
const route = ViaRoute.mount($("#route"), { station: ViaRoute.fromWord($("#route"), $("#word"), $("#iota")), watch: $("#word") });
let SOL = null, seen = null, NOV = false, MK = [];
// ---------------------------------------------------------------- the log: every real call this page makes, timed
let nlog = 0; const tm = () => new Date().toTimeString().slice(0, 8);
const log = (txt, ms) => { nlog++; $("#logn").textContent = nlog + " call" + (nlog === 1 ? "" : "s"); const el = $("#log"), d = document.createElement("div"); d.className = "ll"; d.innerHTML = '<span class="t">' + tm() + "</span><span>" + txt + (ms != null ? ' <i>' + ms + " ms</i>" : "") + "</span>"; el.prepend(d); while (el.children.length > 14) el.lastChild.remove(); };
const timed = async (fn) => { const t0 = performance.now(); const r = await fn(); return [r, Math.round(performance.now() - t0)]; };
// ---------------------------------------------------------------- the strip
async function strip(){ const [c, ms] = await timed(() => V.api("config")); if (!c.error) { SOL = c.sol; $("#s1").textContent = V.usd(c.sol); log("read SOL from Jupiter: " + V.usd(c.sol), ms);
    NOV = !c.vault; if (NOV) { $("#hsub").textContent = "Holders' share switches on with $VIA."; $("#lsub").textContent = "Once $VIA is live, another 0.5% goes to holders every 5 minutes. Until then, trades pay only the broker."; $("#tp").textContent = "0.5% to the broker, on top of pool fees"; $("#txh").textContent = "with $VIA: 0.5% → holders' vault"; } calc(); }
  try { const [s, ms2] = await timed(() => V.rpc("getSlot", [{ commitment: "confirmed" }])); $("#s4").textContent = V.num(s, 0); log("read Solana at slot " + V.num(s, 0), ms2); } catch (e) { $("#s4").textContent = "—"; } }
async function feed(){ const [f, ms] = await timed(() => V.api("fills", "n=12")); const el = $("#feed");
  if (f.error) { el.innerHTML = '<div class="empty">' + V.esc(f.error) + "</div>"; $("#hl").textContent = "can't read the record right now · trying again"; return; }
  log("read the record: " + V.num(f.total, 0) + " fills", ms);
  $("#s2").textContent = V.num(f.total, 0); $("#s2s").textContent = f.partial ? "still reading some" : "read from Solana";
  const paid = f.fills.reduce((a, x) => a + x.brokerFee, 0); $("#s3").textContent = f.total ? V.sol(paid, 4) : "—";
  $("#hl").textContent = f.total ? "live · " + V.num(f.total, 0) + " fills on record" : "live · no fills yet. be the first link";
  if (!f.fills.length) { el.innerHTML = '<div class="empty">no fills yet. <a class="y" href="/broker">make the first link →</a></div>'; return; }
  el.innerHTML = f.fills.map(x => V.fillRow(x)).join("");
  if (seen) f.fills.filter(x => !seen.has(x.sig)).slice(0, 4).reverse().forEach((x, i) => { setTimeout(() => route.fill(x), i * 700); const r = el.querySelector('a[href$="' + x.sig + '"]'); if (r) r.classList.add("new"); });
  seen = new Set(f.fills.map(x => x.sig)); }
async function board(){ const b = await V.api("brokers", "p=all"); const el = $("#tb");
  if (b.error) { el.innerHTML = '<div class="empty">' + V.esc(b.error) + "</div>"; return; }
  if (!b.brokers || !b.brokers.length) { el.innerHTML = '<div class="empty">no brokers on the record yet. the first link to earn tops this board.</div>'; return; }
  el.innerHTML = '<table class="t"><tr><th>#</th><th>broker</th><th class="r">fills</th><th class="r">earned</th></tr>' + b.brokers.slice(0, 5).map((x, i) => "<tr><td>" + (i + 1) + '</td><td><a href="/broker?w=' + x.broker + '">' + V.short(x.broker, 5) + '</a></td><td class="r">' + x.fills + '</td><td class="r y">' + V.sol(x.earned, 5) + "</td></tr>").join("") + "</table>"; }
// ---------------------------------------------------------------- try a route: a real Jupiter quote, drawn as a line
let tc = null, ta = 1, tv = 1, tq = 0;
async function market(){ const [m, ms] = await timed(() => V.api("market")); if (m.error) { $("#tcoins").innerHTML = '<span class="sell mono" style="font-size:12px">' + V.esc(m.error) + "</span>"; return; }
  MK = m.tokens.filter(V.meme); if (!MK.length) MK = m.tokens; ViaRoute.tickers = MK.map(t => t.sym).slice(0, 40); log("read " + MK.length + " coins moving on Jupiter", ms);
  const pick = MK.filter(t => (t.liq || 0) > 2e4).sort((a, b) => (b.vol24 || 0) - (a.vol24 || 0)).slice(0, 7); $("#tcoins").innerHTML = pick.map((t, i) => '<button data-m="' + t.mint + '"' + (i ? "" : ' class="on"') + ">$" + V.esc(t.sym) + "</button>").join(""); tc = pick[0]; quote(); }
$("#tcoins").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; tc = MK.find(t => t.mint === b.dataset.m); $$("#tcoins button").forEach(x => x.classList.toggle("on", x === b)); quote(); });
$("#tamt").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; ta = +b.dataset.v; $$("#tamt button").forEach(x => x.classList.toggle("on", x === b)); quote(); });
$("#tvia").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; tv = +b.dataset.v; $$("#tvia button").forEach(x => x.classList.toggle("on", x === b)); quote(); });
async function quote(){ if (!tc) return; const my = ++tq, amt = Math.round(ta * 1e9), f = V.split(amt, tv ? "link" : null, !NOV), swapIn = amt - f.broker - f.holders;
  $("#metro").classList.add("busy"); const [r, ms] = await timed(() => V.api("quote", new URLSearchParams({ inputMint: V.WSOL, outputMint: tc.mint, amount: String(swapIn), slippageBps: "300" }).toString())); if (my !== tq) return; $("#metro").classList.remove("busy");
  if (r.error) { $("#metro").innerHTML = '<div class="empty">' + V.esc(/route/i.test(r.error) ? "jupiter has no route for this right now" : r.error) + "</div>"; $("#tnums").innerHTML = ""; return; }
  const dec = tc.dec || 6, out = +r.outAmount / Math.pow(10, dec), hops = (r.routePlan || []).map(p => ({ l: (p.swapInfo && p.swapInfo.label) || "pool", pct: p.percent }));
  log("asked Jupiter: " + ta + " SOL → " + V.big(out) + " $" + V.esc(tc.sym) + " via " + V.esc(hops.map(h => h.l).join(" + ") || "—"), ms);
  const st = (n, s, cls) => '<div class="st ' + (cls || "") + '"><i></i><b>' + n + "</b><small>" + s + "</small></div>";
  $("#metro").innerHTML = '<div class="ml">' + st(V.num(ta, 2) + " SOL", "you spend") + st("via", "the station", "y") + hops.map(h => st(V.esc(h.l), h.pct && h.pct < 100 ? h.pct + "% of it" : "pool")).join("") + st(V.big(out) + " $" + V.esc(tc.sym), "you get about", "end") + "</div>"
    + '<div class="mb">' + (f.broker ? '<div class="br"><i></i><b class="y">+' + V.sol(f.broker / 1e9, 5) + '</b><small>to the broker, same transaction</small></div>' : '<div class="br off"><i></i><b>direct</b><small>no broker on this trade</small></div>') + '<div class="br ' + (f.holders ? "" : "off") + '"><i></i><b class="' + (f.holders ? "y" : "") + '">' + (f.holders ? "+" + V.sol(f.holders / 1e9, 5) : "with $VIA") + "</b><small>" + (f.holders ? "to holders' vault" : "holders' 0.5% switches on with $VIA") + "</small></div></div>";
  const nb = (k, v, s) => '<div class="stat"><div class="k">' + k + '</div><div class="v" style="font-size:22px">' + v + '</div><div class="s">' + (s || "") + "</div></div>";
  $("#tnums").innerHTML = nb("into the swap", V.sol(swapIn / 1e9, 4), "after the split") + nb("you get about", V.big(out), "$" + V.esc(tc.sym)) + nb("price impact", V.num(+r.priceImpactPct * 100, 3) + "%", "for this size") + nb("in dollars", SOL ? V.usd(ta * SOL) : "—", "at today's SOL");
  $("#tgo").href = "/trade?m=" + tc.mint; $("#tmeta").textContent = "quoted live in " + ms + " ms · refreshes every 20 s"; }
// ---------------------------------------------------------------- make your link
let mt; $("#ma").addEventListener("input", () => { clearTimeout(mt); mt = setTimeout(async () => { const a = $("#ma").value.trim(), o = $("#mo"); if (!a) { o.innerHTML = ""; return; } if (!V.isAddr(a)) { o.innerHTML = '<span class="sell mono" style="font-size:12px">that isn\'t a Solana address</span>'; return; }
  const link = location.origin + "/v/" + a; o.innerHTML = '<div class="linkbox"><span>' + V.esc(link) + '</span><button class="btn sm y" data-copy="' + V.esc(link) + '">Copy</button></div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><a class="btn sm" target="_blank" rel="noopener" href="https://x.com/intent/tweet?text=' + encodeURIComponent("trade any solana coin via me\n" + link) + '">Post it on X ↗</a><a class="btn sm" href="/broker?w=' + a + '">Your stats</a></div>';
  try { const b = await V.balance(a); log("checked " + V.short(a) + ": " + V.sol(b / 1e9, 4), null); } catch (e) {} }, 250); });
// ---------------------------------------------------------------- the math
const cr = $("#cr"); function calc(){ const v = +cr.value; $("#cv").textContent = V.num(v, 0); $("#c1").textContent = V.sol(v * .005, 4); $("#c2").textContent = V.sol(v * .005 * 30, 3); $("#c3").textContent = SOL ? V.usd(v * .005 * SOL) + " / day" : "—"; $("#c4").textContent = NOV ? "starts with $VIA" : V.sol(v * .005, 4); $$("#cchips button").forEach(b => b.classList.toggle("on", +b.dataset.v === v)); }
cr.addEventListener("input", calc); $("#cchips").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { cr.value = b.dataset.v; calc(); } });
// ---------------------------------------------------------------- the rail
const secs = $$("section.sec[id], section.hero"); $("#rail").innerHTML = secs.map(s => '<a href="#' + (s.id || "top") + '"></a>').join("");
const ra = $$("#rail a"); const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const i = secs.indexOf(e.target); ra.forEach((a, j) => a.classList.toggle("on", i === j)); } }), { rootMargin: "-45% 0px -45% 0px" }); secs.forEach(s => io.observe(s));
strip().then(quote); feed(); board(); market(); calc();
setInterval(() => { if (!document.hidden) feed(); }, 15000); setInterval(() => { if (!document.hidden) { quote(); } }, 20000); setInterval(() => { if (!document.hidden) { strip(); board(); } }, 45000);
})();
