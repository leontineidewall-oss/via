// via · the board
(function(){
const V = VIA, $ = V.$, $$ = V.$$; V.boot("brokers"); let p = "all";
async function load(){ const el = $("#board"); const r = await V.api("brokers", "p=" + p);
  if (r.error) { el.innerHTML = '<div class="empty">' + V.esc(r.error) + "</div>"; return; } if (!r.live) { el.innerHTML = '<div class="empty">the record starts when the fee vault is set.</div>'; $("#note").textContent = ""; return; }
  $("#note").textContent = "from " + V.num(r.onRecord, 0) + " fills on record";
  el.innerHTML = r.brokers.length ? '<table class="t"><tr><th>#</th><th>broker</th><th class="r">fills</th><th class="r hide-s">traders</th><th class="r hide-s">volume</th><th class="r">earned</th><th class="r hide-s">last</th></tr>' + r.brokers.map((x, i) => "<tr><td>" + (i + 1) + '</td><td><a href="/broker?w=' + x.broker + '">' + V.short(x.broker, 6) + '</a></td><td class="r">' + x.fills + '</td><td class="r hide-s">' + x.traders + '</td><td class="r hide-s">' + V.sol(x.volume, 3) + '</td><td class="r y">' + V.sol(x.earned, 5) + '</td><td class="r hide-s dim">' + V.ago(x.last) + "</td></tr>").join("") + "</table>"
    : '<div class="empty">no broker earned in this window yet. <a class="y" href="/broker">make a link →</a></div>'; }
$("#per").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; p = b.dataset.p; $$("#per button").forEach(x => x.classList.toggle("on", x === b)); load(); });
load(); setInterval(() => { if (!document.hidden) load(); }, 30000);
})();
