// via · receipts: check any signature, watch the fills land
(function(){
const V = VIA, $ = V.$; V.boot("receipts");
const kv = (k, v, c) => '<div class="kv"><span>' + k + '</span><span class="' + (c || "") + '">' + v + "</span></div>";
async function check(s){ const el = $("#res"); s = (s || "").trim(); if (!s) return; history.replaceState(null, "", "/receipts?s=" + s); el.innerHTML = '<div class="dim mono" style="font-size:12px">reading it from Solana…</div>';
  const r = await V.api("tx", "s=" + encodeURIComponent(s)); if (r.error) { el.innerHTML = '<div class="sell mono" style="font-size:12px">' + V.esc(r.error) + "</div>"; return; }
  const f = r.via; if (!f) { el.innerHTML = '<div class="receipt" style="border-color:var(--line2);background:none">' + kv("on solana", r.ok ? "yes, it succeeded" : "yes, but it failed") + kv("a via fill", "no. there's no via memo or vault transfer in it") + kv("transaction", '<a href="' + V.scan("tx", s) + '" target="_blank" rel="noopener">solscan ↗</a>') + "</div>"; return; }
  if (f.kind === "payout") { el.innerHTML = '<div class="receipt">' + kv("a holders' payout", "yes") + kv("paid", V.sol(f.total / 1e9)) + kv("wallets", f.n) + kv("when", new Date(f.t * 1000).toLocaleString()) + kv("transaction", '<a href="' + V.scan("tx", s) + '" target="_blank" rel="noopener">solscan ↗</a>') + "</div>"; return; }
  el.innerHTML = '<div class="receipt"><div class="eyebrow" style="font-size:10.5px"><b>a via fill</b> receipt</div>' + kv("when", new Date(f.t * 1000).toLocaleString()) + kv("trader", '<a href="' + V.scan("account", f.trader) + '" target="_blank" rel="noopener">' + V.short(f.trader, 5) + "</a>") + kv(f.side, (f.amount != null ? V.num(f.amount, 4) + " " : "") + (f.sym ? "$" + V.esc(f.sym) : V.short(f.mint)))
    + kv("size", V.sol(f.size, 4)) + kv("broker", f.broker ? '<a href="/broker?w=' + f.broker + '">' + V.short(f.broker, 5) + "</a> +" + V.sol(f.brokerFee, 6) : "direct", f.broker ? "y" : "dim") + kv("holders' vault", "+" + V.sol(f.holdersFee, 6), "y") + kv("slot", V.num(f.slot, 0)) + kv("transaction", '<a href="' + V.scan("tx", s) + '" target="_blank" rel="noopener">' + V.short(s, 6) + " ↗</a>") + "</div>"; }
$("#chk").onclick = () => check($("#sig").value); $("#sig").addEventListener("keydown", e => { if (e.key === "Enter") check($("#sig").value); });
let seen = null; async function feed(){ const f = await V.api("fills", "n=60"); const el = $("#feed");
  if (f.error) { el.innerHTML = '<div class="empty">' + V.esc(f.error) + "</div>"; $("#lv").textContent = "can't read right now"; return; } if (!f.live) { el.innerHTML = '<div class="empty">the record starts when the fee vault is set.</div>'; $("#lv").textContent = "waiting for the vault"; return; }
  $("#lv").textContent = V.num(f.total, 0) + " on record"; el.innerHTML = f.fills.length ? f.fills.map(x => V.fillRow(x)).join("") : '<div class="empty">no fills yet.</div>';
  if (seen) f.fills.filter(x => !seen.has(x.sig)).forEach(x => { const r = el.querySelector('a[href$="' + x.sig + '"]'); if (r) r.classList.add("new"); }); seen = new Set(f.fills.map(x => x.sig)); }
const s = new URL(location.href).searchParams.get("s"); if (s) { $("#sig").value = s; check(s); }
feed(); setInterval(() => { if (!document.hidden) feed(); }, 15000);
})();
