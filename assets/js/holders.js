// via · holders
(function(){
const V = VIA, $ = V.$; V.boot("holders"); let H = null;
async function load(){ const h = await V.api("holders"); if (h.error) { $("#pays").innerHTML = '<div class="empty">' + V.esc(h.error) + "</div>"; return; } H = h;
  $("#h1").textContent = h.pending != null ? V.sol(h.pending / 1e9, 4) : "—"; $("#h3").textContent = h.live ? V.sol(h.feesOnRecord, 5) : "—";
  $("#h4").textContent = h.token ? V.usd(h.token.price) : "—"; $("#h4s").textContent = h.token ? V.num(h.token.holders, 0) + " holders · " + V.usd(h.token.mcap) + " mcap" : h.mint ? V.short(h.mint, 5) : "not live yet";
  $("#va").innerHTML = h.vault ? '<a href="' + V.scan("account", h.vault) + '" target="_blank" rel="noopener">' + V.short(h.vault, 5) + " ↗</a>" : "not set yet";
  $("#pays").innerHTML = !h.live ? '<div class="empty">the vault isn\'t set yet.</div>' : h.payouts.length ? '<table class="t"><tr><th>when</th><th class="r">paid</th><th class="r">wallets</th><th class="r">tx</th></tr>' + h.payouts.map(p => '<tr><td class="dim">' + V.ago(p.t) + '</td><td class="r y">' + V.sol(p.total / 1e9, 5) + '</td><td class="r">' + p.n + '</td><td class="r"><a href="' + V.scan("tx", p.sig) + '" target="_blank" rel="noopener">↗</a></td></tr>').join("") + "</table>"
    : '<div class="empty">' + (h.payoutsOn ? "no payout yet. rounds under 0.01 SOL roll over." : "payouts start when $VIA is live. until then the vault fills.") + "</div>"; tick(); }
function tick(){ if (!H) return; if (!H.payoutsOn) { $("#h2").textContent = "—"; $("#h2s").textContent = "starts when $VIA is live"; return; } const p = H.everyMin * 60e3, left = p - (Date.now() % p), m = Math.floor(left / 60e3), s = Math.floor(left / 1e3) % 60; $("#h2").textContent = m + ":" + String(s).padStart(2, "0"); $("#h2s").textContent = "every " + H.everyMin + " minutes"; }
load(); setInterval(tick, 1000); setInterval(() => { if (!document.hidden) load(); }, 30000);
})();
