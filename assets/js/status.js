// via · status: the same calls the site makes, timed in this tab
(function(){
const V = VIA, $ = V.$; V.boot("status");
const C = [
  ["Server", "via's own api, /api/via?a=config", async () => { const c = await V.api("config"); if (c.error) throw new Error(c.error); return c.vault ? "fee vault " + V.short(c.vault, 4) + (c.payouts ? " · payouts on" : " · payouts start when $VIA is live") : "up · the fee vault isn't set yet"; }],
  ["Solana", "the relay, getSlot", async () => "slot " + V.num(await V.rpc("getSlot", [{ commitment: "confirmed" }]), 0)],
  ["Blockhash", "the relay, getLatestBlockhash", async () => { const r = await V.rpc("getLatestBlockhash", [{ commitment: "confirmed" }]); return "valid until block " + V.num(r.value.lastValidBlockHeight, 0); }],
  ["Jupiter quote", "1 SOL → USDC", async () => { const r = await V.api("quote", "inputMint=" + V.WSOL + "&outputMint=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v&amount=1000000000&slippageBps=50"); if (r.error) throw new Error(r.error); return "1 SOL ≈ " + V.usd(+r.outAmount / 1e6); }],
  ["Jupiter tokens", "trending coins", async () => { const r = await V.api("market"); if (r.error) throw new Error(r.error); return r.tokens.length + " coins"; }],
  ["The record", "the vault's history on Solana", async () => { const r = await V.api("fills", "n=1"); if (r.error) throw new Error(r.error); return r.live ? V.num(r.total, 0) + " fills on record" + (r.partial ? " · still reading some" : "") : "waiting for the fee vault"; }],
  ["Browser keys", "WebCrypto ed25519 in this browser", async () => { if (!(await V.keyOk())) throw new Error("not available here. connect a wallet instead"); return "available"; }],
  ["Third-party scripts", "scripts from anywhere but this site", async () => { const n = [...document.scripts].filter(s => s.src && new URL(s.src).host !== location.host).length; if (n) throw new Error(n + " found"); return "0"; }],
  ["Cookies", "cookies via sets", async () => document.cookie ? "some, from your browser" : "none"],
];
async function run(){ const el = $("#checks"); el.innerHTML = C.map((c, i) => '<div class="chk" id="c' + i + '"><span class="i"></span><div>' + c[0] + "<small>" + c[1] + '</small></div><span class="dim">…</span></div>').join(""); let bad = 0, slow = 0;
  await Promise.all(C.map(async (c, i) => { const t0 = performance.now(), r = $("#c" + i); try { const v = await c[2](), ms = Math.round(performance.now() - t0); const s = ms > 2500; if (s) slow++; r.className = "chk " + (s ? "slow" : "ok"); r.lastChild.innerHTML = V.esc(v) + ' <span class="dim">' + ms + " ms</span>"; } catch (e) { bad++; r.className = "chk bad"; r.lastChild.innerHTML = '<span class="sell">' + V.esc(e.message) + "</span>"; } }));
  $("#sum").textContent = bad ? bad + " of " + C.length + " not answering" : slow ? "working, " + slow + " slow" : "everything answering"; }
$("#again").onclick = run; run(); setInterval(() => { if (!document.hidden) run(); }, 20000);
})();
