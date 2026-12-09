// via · your key: make, fund, cash out, export, burn
(function(){
const V = VIA, $ = V.$; V.boot("key");
async function paint(){ await V.loadKey(); $("#none").hidden = !!V.key; $("#has").hidden = !V.key; if (!V.key) { if (!(await V.keyOk())) { $("#nokey").hidden = false; $("#make").disabled = true; } return; }
  $("#ad").textContent = V.key.pub; bal(); }
async function bal(){ if (!V.key) return; try { const [s, h, c] = await Promise.all([V.balance(V.key.pub), V.holdings(V.key.pub), V.config().catch(() => ({}))]); $("#bs").textContent = V.num(s / 1e9, 6); $("#bu").textContent = c.sol ? V.usd(s / 1e9 * c.sol) : "—"; $("#bs").dataset.l = s;
    const ts = Object.values(h); $("#bn").textContent = ts.length; if (!ts.length) { $("#toks").innerHTML = ""; return; } const info = {}; for (const t of ts.slice(0, 20)) { const r = await V.api("token", "m=" + t.mint); if (!r.error) info[t.mint] = r; }
    $("#toks").innerHTML = ts.map(t => '<div class="kv"><span>' + (info[t.mint] ? "$" + V.esc(info[t.mint].sym) : V.short(t.mint)) + "</span><span>" + V.num(t.ui, 4) + ' · <a href="/trade?m=' + t.mint + '">sell</a></span></div>').join(""); }
  catch (e) { $("#bs").textContent = "—"; } }
$("#make").onclick = async () => { try { await V.makeKey(); V.toast("a key was made in this browser"); paint(); } catch (e) { V.toast(e.message); } };
$("#imp").onclick = () => { $("#impf").hidden = !$("#impf").hidden; };
$("#impgo").onclick = async () => { try { await V.importKey($("#impv").value); $("#impv").value = ""; V.toast("key imported"); paint(); } catch (e) { V.toast(e.message); } };
$("#adc").onclick = () => V.copy(V.key.pub);
const sk = $("#sk"), show = v => { sk.style.filter = v ? "none" : "blur(6px)"; sk.firstChild.textContent = v ? V.exportKey() : "••••••••••••••••••••••••••••••••••••••••••••••••••••••••"; };
["pointerdown"].forEach(e => $("#hold").addEventListener(e, () => show(true))); ["pointerup", "pointerleave", "pointercancel"].forEach(e => $("#hold").addEventListener(e, () => show(false)));
$("#skc").onclick = () => { if (!$("#skc")._arm) { $("#skc")._arm = 1; V.toast("tap again to copy your secret key"); setTimeout(() => { $("#skc")._arm = 0; }, 3000); return; } V.copy(V.exportKey()); };
$("#burn").onclick = () => { if ($("#bt").value.trim().toLowerCase() !== "burn") return V.toast('type "burn" first'); V.burnKey(); $("#bt").value = ""; V.toast("the key is gone from this browser"); paint(); };
$("#max").onclick = () => { const l = +$("#bs").dataset.l || 0; $("#amt").value = Math.max(0, (l - 5000) / 1e9).toFixed(9).replace(/0+$/, "").replace(/\.$/, ""); };
$("#send").onclick = async () => { const to = $("#to").value.trim(), a = parseFloat($("#amt").value), m = $("#sm"), l = +$("#bs").dataset.l || 0; if (!V.isAddr(to)) return m.innerHTML = '<span class="sell">that isn\'t a Solana address</span>'; if (!(a > 0)) return m.innerHTML = '<span class="sell">enter an amount</span>';
  const lam = Math.round(a * 1e9), all = lam + 5000 >= l - 1000, send = all ? l - 5000 : lam; if (send <= 0 || send + 5000 > l) return m.innerHTML = '<span class="sell">not enough SOL (keep 0.000005 for the fee)</span>';
  const left = l - send - 5000; if (left > 0 && left < 890880) return m.innerHTML = '<span class="sell">either send everything (max) or leave at least 0.00089 SOL</span>';
  const prev = V.mode; V.use("key"); const b = $("#send"); b.disabled = true;
  try { m.textContent = "building and simulating…"; const tx = await V.buildSend(V.key.pub, to, send); const sim = await V.simulate(tx); if (sim.err) throw new Error(V.why(sim)); m.textContent = "signing with this browser's key…"; const sig = await V.send(await V.sign(tx));
    m.innerHTML = '<span class="buy">sent ' + V.sol(send / 1e9) + '</span> · <a href="' + V.scan("tx", sig) + '" target="_blank" rel="noopener">solscan ↗</a>'; $("#amt").value = ""; setTimeout(bal, 1500); }
  catch (e) { m.innerHTML = '<span class="sell">' + V.esc(e.message) + "</span>"; } b.disabled = false; if (prev && prev !== "key") V.use(prev); };
paint(); setInterval(() => { if (!document.hidden) bal(); }, 30000);
})();
