// via · home: the route, the live strip, the feed, the math, the board
(function(){
const V = VIA, $ = V.$, $$ = V.$$; V.boot("home");
const route = ViaRoute.mount($("#route"), $("#word"), $("#iota"));
let SOL = null, seen = null, NOV = false;
async function strip(){ const c = await V.api("config"); if (!c.error) { SOL = c.sol; $("#s1").textContent = V.usd(c.sol); }
  V.rpc("getSlot", [{ commitment: "confirmed" }]).then(s => { $("#s4").textContent = V.num(s, 0); }).catch(() => { $("#s4").textContent = "—"; });
  NOV = c && !c.error && !c.vault; if (NOV) { $("#tp").textContent = "0.5% to the broker, on top of pool fees"; } calc(); }
async function feed(){ const f = await V.api("fills", "n=12"); const el = $("#feed");
  if (f.error) { el.innerHTML = '<div class="empty">' + V.esc(f.error) + "</div>"; $("#hl").textContent = "can't read the vault right now · trying again"; return; }
  if (!f.live) { el.innerHTML = '<div class="empty">the record starts when the fee vault is set.</div>'; $("#s2").textContent = "—"; $("#s3").textContent = "—"; return; }
  $("#s2").textContent = V.num(f.total, 0); $("#s2s").textContent = f.partial ? "still reading some" : "read from the vault";
  const paid = f.fills.reduce((a, x) => a + x.brokerFee, 0); $("#s3").textContent = f.total ? V.sol(paid, 4) : "—";
  $("#hl").textContent = f.total ? "live · " + V.num(f.total, 0) + " fills on record" : "live · no fills yet. be the first link";
  if (!f.fills.length) { el.innerHTML = '<div class="empty">no fills yet. <a class="y" href="/broker">make the first link →</a></div>'; return; }
  el.innerHTML = f.fills.map(x => V.fillRow(x)).join("");
  if (seen) f.fills.filter(x => !seen.has(x.sig)).slice(0, 4).reverse().forEach((x, i) => { setTimeout(() => route.fill(x), i * 700); const r = el.querySelector('a[href$="' + x.sig + '"]'); if (r) r.classList.add("new"); });
  seen = new Set(f.fills.map(x => x.sig)); }
async function board(){ const b = await V.api("brokers", "p=all"); const el = $("#tb");
  if (b.error) { el.innerHTML = '<div class="empty">' + V.esc(b.error) + "</div>"; return; }
  if (!b.brokers || !b.brokers.length) { el.innerHTML = '<div class="empty">no brokers on the record yet. the first link to earn tops this board.</div>'; return; }
  el.innerHTML = '<table class="t"><tr><th>#</th><th>broker</th><th class="r">fills</th><th class="r hide-s">traders</th><th class="r">earned</th></tr>' + b.brokers.slice(0, 5).map((x, i) => "<tr><td>" + (i + 1) + '</td><td><a href="/broker?w=' + x.broker + '">' + V.short(x.broker, 5) + '</a></td><td class="r">' + x.fills + '</td><td class="r hide-s">' + x.traders + '</td><td class="r y">' + V.sol(x.earned, 5) + "</td></tr>").join("") + "</table>"; }
// the math
const cr = $("#cr"); function calc(){ const v = +cr.value; $("#cv").textContent = V.num(v, 0); $("#c1").textContent = V.sol(v * .005, 4); $("#c2").textContent = V.sol(v * .005 * 30, 3); $("#c3").textContent = SOL ? V.usd(v * .005 * SOL) + " / day" : "—"; $("#c4").textContent = NOV ? "starts when $VIA is live" : V.sol(v * .005, 4); $$("#cchips button").forEach(b => b.classList.toggle("on", +b.dataset.v === v)); }
cr.addEventListener("input", calc); $("#cchips").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { cr.value = b.dataset.v; calc(); } });
strip().then(calc); feed(); board(); calc();
setInterval(() => { if (!document.hidden) { feed(); } }, 15000); setInterval(() => { if (!document.hidden) { strip(); board(); } }, 45000);
})();
