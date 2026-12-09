// via · get your link
(function(){
const V = VIA, $ = V.$; V.boot("broker");
const inp = $("#addr"); let cur = null;
async function show(a){ cur = a; const out = $("#out"); if (!V.isAddr(a)) { out.innerHTML = a ? '<p class="sell mono" style="font-size:12px">that isn\'t a Solana address</p>' : ""; $("#stats").hidden = true; return; }
  history.replaceState(null, "", "/broker?w=" + a); const link = location.origin + "/v/" + a, tw = "https://x.com/intent/tweet?text=" + encodeURIComponent("trade any solana coin via me\n" + link);
  out.innerHTML = '<label class="lab">Your link</label><div class="linkbox"><span id="lk">' + V.esc(link) + '</span><button class="btn sm y" data-copy="' + V.esc(link) + '">Copy</button></div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><a class="btn sm" href="' + tw + '" target="_blank" rel="noopener">Post it on X ↗</a><a class="btn sm" href="/v/' + a + '">Open it</a></div><div id="bw" class="mono" style="font-size:12px;margin-top:12px"></div>';
  V.balance(a).then(b => { $("#bw").innerHTML = b >= 1e6 ? '<span class="buy">✓ this wallet holds ' + V.sol(b / 1e9) + ", fees can land</span>" : '<span class="warn">this wallet holds ' + V.sol(b / 1e9) + ". keep ~0.001 SOL in it so small fees can land</span>"; }).catch(() => {});
  $("#stats").hidden = false; $("#sg").innerHTML = '<div class="card stat"><div class="k">reading…</div><div class="v">—</div></div>'; const r = await V.api("broker", "w=" + a); if (cur !== a) return;
  if (r.error) { $("#sg").innerHTML = '<div class="empty">' + V.esc(r.error) + "</div>"; $("#feed").innerHTML = ""; return; }
  const st = (k, v, s) => '<div class="card stat"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + (s || "") + "</div></div>";
  $("#sg").innerHTML = st("earned", r.fills ? V.sol(r.earned, 5) : "—", "paid in the trades") + st("fills", r.live ? V.num(r.fills, 0) : "—", "through this link") + st("traders", r.live ? V.num(r.traders, 0) : "—", "different wallets") + st("rank", r.rank ? "#" + r.rank : "—", r.of ? "of " + r.of + " brokers" : "no brokers yet");
  $("#feed").innerHTML = !r.live ? '<div class="empty">the record starts when the fee vault is set.</div>' : r.recent.length ? r.recent.map(x => V.fillRow(x)).join("") : '<div class="empty">no fills through this link yet. share it.</div>'; }
let t; inp.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => show(inp.value.trim()), 250); });
$("#mine").onclick = async () => { try { const a = await V.connect(); inp.value = a; show(a); } catch (e) { if (e.message !== "cancelled") V.toast(e.message); } };
const w = new URL(location.href).searchParams.get("w"); if (V.isAddr(w)) { inp.value = w; show(w); } else document.addEventListener("via:wallet", function f(){ if (V.addr && !inp.value) { inp.value = V.addr; show(V.addr); } }, { once: true });
})();
