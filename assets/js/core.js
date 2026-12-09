// via · shared: helpers, the relay, the wallet (a key made in this browser, or your own wallet), the swap with its split, page chrome
(function(){
const V = window.VIA = {}, X = window.ViaTx;
const $ = V.$ = (s, r) => (r || document).querySelector(s), $$ = V.$$ = (s, r) => [...(r || document).querySelectorAll(s)];
V.esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
V.short = (a, n) => a ? a.slice(0, n || 4) + "…" + a.slice(-(n || 4)) : "—";
V.num = (v, d) => v == null || isNaN(v) ? "—" : Number(v).toLocaleString("en-US", { maximumFractionDigits: d == null ? 2 : d });
V.big = v => v == null || isNaN(v) ? "—" : Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(2) + "B" : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + "M" : Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(1) + "K" : V.num(v, Math.abs(v) < 1 ? 6 : 2);
V.usd = v => v == null || isNaN(v) ? "—" : "$" + (Math.abs(v) >= 1e4 ? V.big(v) : Math.abs(v) >= 1 ? V.num(v, 2) : Number(v).toPrecision(3));
V.sol = (v, d) => v == null || isNaN(v) ? "—" : V.num(v, d == null ? (Math.abs(v) < .01 ? 6 : 4) : d) + " SOL";
V.pct = (v, d) => v == null || isNaN(v) ? "—" : (v > 0 ? "+" : "") + Number(v).toFixed(d == null ? 2 : d) + "%";
V.ago = t => { if (!t) return "—"; const s = Math.max(0, Date.now() / 1000 - t); return s < 60 ? Math.floor(s) + "s ago" : s < 3600 ? Math.floor(s / 60) + "m ago" : s < 86400 ? Math.floor(s / 3600) + "h ago" : Math.floor(s / 86400) + "d ago"; };
V.isAddr = X.isAddr; V.meme = t => !(t.tags || []).some(g => /stock|rwa|equit|pre-ipo|prestock|stable|lst/i.test(g)) && !/^(usd|eur|pyusd)|usd[a-z]?$/i.test(t.sym || "") && !(t.price > .97 && t.price < 1.03); V.RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
V.scan = (k, v) => "https://solscan.io/" + k + "/" + v;
V.LAMPORTS = 1e9; V.WSOL = "So11111111111111111111111111111111111111112";
V.store = { get: k => { try { return localStorage.getItem("via:" + k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem("via:" + k) : localStorage.setItem("via:" + k, v); } catch (e) {} } };
V.api = async (a, qs, body) => { try { const r = await fetch("/api/via?a=" + a + (qs ? "&" + qs : ""), body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : { headers: { accept: "application/json" } }); const j = await r.json().catch(() => ({ error: "the server sent something unreadable" })); if (!r.ok && !j.error) j.error = "unavailable right now"; return j; } catch (e) { return { error: "can't reach via right now" }; } };
V.rpc = async (method, params) => { const j = await V.api("rpc", "", { method, params }); if (j.error) { const e = new Error(j.error); e.rpc = j.rpc; throw e; } return j.result; };
V.toast = m => { let t = $("#toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); } t.textContent = m; t.classList.add("on"); clearTimeout(V._t); V._t = setTimeout(() => t.classList.remove("on"), 2800); };
V.copy = txt => { try { navigator.clipboard.writeText(txt); } catch (e) {} V.toast("copied " + (txt.length > 24 ? V.short(txt, 6) : txt)); };
let CFG = null; V.config = async () => { if (CFG) return CFG; const c = await V.api("config"); if (c.error) throw new Error(c.error); CFG = c; return c; };
// the mark: one line in, the station, two lines out
V.MARK = '<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><path d="M2 32h18" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M28 32h8l10-12h8M36 32l10 12h8" fill="none" stroke="#ffd60a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="24" cy="32" r="11" fill="#ffd60a"/><circle cx="24" cy="32" r="4.5" fill="#050506"/><circle cx="56" cy="20" r="4" fill="#ffd60a"/><circle cx="56" cy="44" r="4" fill="#ffd60a"/></svg>';

// ---------------------------------------------------------------- the browser key: made here with WebCrypto, kept only in this browser
const P8 = X.cat([new Uint8Array([48, 46, 2, 1, 0, 48, 5, 6, 3, 43, 101, 112, 4, 34, 4, 32])]);
V.keyOk = async () => { try { await crypto.subtle.generateKey({ name: "Ed25519" }, false, ["sign"]); return true; } catch (e) { return false; } };
const pubOf = async seed => { const k = await crypto.subtle.importKey("pkcs8", X.cat([P8, seed]), { name: "Ed25519" }, true, ["sign"]); const j = await crypto.subtle.exportKey("jwk", k); return X.b58e(Uint8Array.from(atob(j.x.replace(/-/g, "+").replace(/_/g, "/") + "="), c => c.charCodeAt(0))); };
V.key = null; // { pub, seed }
V.loadKey = async () => { const s = V.store.get("seed"); if (!s) { V.key = null; return null; } try { const seed = X.b58d(s); V.key = { seed, pub: await pubOf(seed) }; } catch (e) { V.key = null; } return V.key; };
V.makeKey = async () => { const k = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign"]); const p8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", k.privateKey)), seed = p8.slice(p8.length - 32);
  V.store.set("seed", X.b58e(seed)); await V.loadKey(); V.use("key"); return V.key; };
V.importKey = async str => { let b; str = String(str || "").trim(); try { b = str[0] === "[" ? Uint8Array.from(JSON.parse(str)) : X.b58d(str); } catch (e) { throw new Error("that isn't a secret key"); } if (b.length !== 64 && b.length !== 32) throw new Error("a secret key is 64 bytes");
  const seed = b.slice(0, 32), pub = await pubOf(seed); if (b.length === 64 && X.b58e(b.slice(32)) !== pub) throw new Error("that key doesn't match its own address"); V.store.set("seed", X.b58e(seed)); await V.loadKey(); V.use("key"); return V.key; };
V.exportKey = () => V.key ? X.b58e(X.cat([V.key.seed, X.b58d(V.key.pub)])) : null;
V.burnKey = () => { V.store.set("seed", null); V.key = null; if (V.mode === "key") V.use(null); };
const signWithKey = async msg => { const k = await crypto.subtle.importKey("pkcs8", X.cat([P8, V.key.seed]), { name: "Ed25519" }, false, ["sign"]); return new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, k, msg)); };

// ---------------------------------------------------------------- your own wallet: connect and sign, nothing else
const PROV = [["Phantom", () => window.phantom && window.phantom.solana, "https://phantom.com/download"], ["Solflare", () => window.solflare && window.solflare.isSolflare ? window.solflare : null, "https://solflare.com/download"], ["Backpack", () => (window.backpack && window.backpack.solana) || null, "https://backpack.app/download"]];
V.ext = null; V.mode = null; V.addr = null;
V.use = mode => { V.mode = mode; V.addr = mode === "key" && V.key ? V.key.pub : mode === "ext" && V.ext ? V.ext.pub : null; V.store.set("mode", mode); document.dispatchEvent(new CustomEvent("via:wallet")); };
V.pickWallet = () => new Promise((ok, no) => { let m = $("#wmodal"); if (!m) { m = document.createElement("div"); m.id = "wmodal"; m.className = "modal"; document.body.appendChild(m); }
  m.innerHTML = '<div class="box"><h3>How do you want to trade?</h3><p>A key made in this browser needs no app and no account. Or connect your own wallet: via only asks it to sign.</p><div class="wl">'
    + '<button data-k>' + (V.key ? "Use this browser's key<small>" + V.short(V.key.pub, 4) + "</small>" : "Make a key in this browser<small>one click</small>") + "</button>"
    + PROV.map(([n, f, url], i) => f() ? '<button data-i="' + i + '">' + n + "<small>detected</small></button>" : '<a href="' + url + '" target="_blank" rel="noopener">' + n + "<small>install ↗</small></a>").join("") + '</div><button class="btn sm" style="margin-top:14px;width:100%" data-x>cancel</button></div>';
  m.classList.add("on"); const close = () => m.classList.remove("on");
  m.onclick = async e => { if (e.target === m || e.target.closest("[data-x]")) { close(); return no(new Error("cancelled")); }
    if (e.target.closest("[data-k]")) { try { if (!V.key) { if (!(await V.keyOk())) throw new Error("this browser can't make keys. connect a wallet instead"); await V.makeKey(); V.toast("a key was made in this browser"); } else V.use("key"); close(); ok(V.addr); } catch (err) { close(); no(err); } return; }
    const b = e.target.closest("button[data-i]"); if (!b) return; const [name, f] = PROV[+b.dataset.i], p = f();
    try { const r = await p.connect(); const pk = (r && r.publicKey) || p.publicKey; V.ext = { p, pub: pk.toString(), name }; V.use("ext"); close(); ok(V.addr); } catch (err) { close(); no(new Error("you cancelled it in your wallet. nothing happened.")); } }; });
V.connect = async () => V.addr || V.pickWallet();
V.disconnect = () => { try { V.ext && V.ext.p.disconnect && V.ext.p.disconnect(); } catch (e) {} V.ext = null; V.use(null); };
let W3 = null; const web3 = () => W3 || (W3 = new Promise((ok, no) => { if (window.solanaWeb3) return ok(window.solanaWeb3); const s = document.createElement("script"); s.src = "/assets/vendor/web3.js"; s.onload = () => window.solanaWeb3 ? ok(window.solanaWeb3) : no(new Error("couldn't load the signer")); s.onerror = () => { W3 = null; no(new Error("couldn't load the signer")); }; document.head.appendChild(s); }));
// sign a transaction (bytes) with whatever is active; returns the signed bytes
V.sign = async tx => { const t = X.parse(tx);
  if (V.mode === "key") { if (t.keys[0] !== V.key.pub) throw new Error("this transaction isn't for this key"); return X.wrap(t.msg, [await signWithKey(t.msg)]); }
  if (V.mode === "ext") { const w = await web3(), vt = t.version === "legacy" ? w.Transaction.from(tx) : w.VersionedTransaction.deserialize(tx); let s;
    try { s = await V.ext.p.signTransaction(vt); } catch (e) { throw new Error("you didn't sign it. nothing moved."); } return new Uint8Array(s.serialize()); }
  throw new Error("connect first"); };
V.send = async signed => { const sig = await V.rpc("sendTransaction", [X.b64e(signed), { encoding: "base64", skipPreflight: true, maxRetries: 4 }]);
  for (let i = 0; i < 45; i++) { await new Promise(r => setTimeout(r, 1300)); const st = (await V.rpc("getSignatureStatuses", [[sig]]).catch(() => null)); const s = st && st.value && st.value[0];
    if (s && s.err) { const e = new Error("solana rejected it: " + JSON.stringify(s.err)); e.sig = sig; throw e; } if (s && (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized")) return sig; }
  const e = new Error("sent, but not confirmed yet. check it on solscan"); e.sig = sig; throw e; };
V.simulate = async tx => { const r = await V.rpc("simulateTransaction", [X.b64e(tx), { encoding: "base64", sigVerify: false, replaceRecentBlockhash: true, commitment: "confirmed" }]); return r.value; };
V.why = sim => { const logs = (sim.logs || []).join("\n"); if (/insufficient lamports|insufficient funds|0x1\b/i.test(logs) || /InsufficientFunds/.test(JSON.stringify(sim.err))) return "not enough SOL for this trade and its fees";
  if (/slippage|0x1771|6001/i.test(logs)) return "the price moved past your slippage. try again or raise it"; if (/AccountNotFound/.test(JSON.stringify(sim.err))) return "this wallet has no SOL yet. fund it first";
  return "the simulation failed: " + JSON.stringify(sim.err).slice(0, 120); };
V.balance = async a => (await V.rpc("getBalance", [a, { commitment: "confirmed" }])).value;
V.holdings = async a => { const out = {}; for (const p of ["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EnH9qMBmmUhZq9YG8Bgnjx"]) { const r = await V.rpc("getTokenAccountsByOwner", [a, { programId: p }, { encoding: "jsonParsed", commitment: "confirmed" }]).catch(() => null);
  (r && r.value || []).forEach(x => { const i = x.account.data.parsed.info; const amt = i.tokenAmount; if (+amt.amount > 0) { const o = out[i.mint] || { mint: i.mint, raw: 0n, ui: 0, dec: amt.decimals }; o.raw += BigInt(amt.amount); o.ui += +amt.uiAmountString; out[i.mint] = o; } }); } return out; };

// ---------------------------------------------------------------- the swap: Jupiter's route, plus the split, in one transaction
// buy: you spend `amount` lamports; 0.5% goes to the broker, 0.5% to holders, the rest buys the coin.
// sell: you sell `amount` raw tokens; 0.5% + 0.5% of the minimum SOL you'll get comes out after the swap.
V.split = (amount, broker, vault) => { const b = broker ? Math.floor(amount * 50 / 1e4) : 0, h = vault ? Math.floor(amount * 50 / 1e4) : 0; return { broker: b, holders: h }; };
V.buildSwap = async o => { const c = await V.config();
  const payer = o.payer, buy = o.side === "buy"; let broker = o.broker && o.broker !== payer && X.isAddr(o.broker) ? o.broker : null, note = null;
  const [vb, bb] = await Promise.all([c.vault ? V.balance(c.vault) : Promise.resolve(1), broker ? V.balance(broker) : Promise.resolve(1)]);
  let fees = buy ? V.split(o.amount, broker, c.vault) : null; const swapIn = buy ? o.amount - fees.broker - fees.holders : o.amount;
  const qs = new URLSearchParams({ inputMint: buy ? V.WSOL : o.mint, outputMint: buy ? o.mint : V.WSOL, amount: String(swapIn), slippageBps: String(o.slippageBps || 100) });
  const quote = await V.api("quote", qs.toString()); if (quote.error) throw new Error(/no route|could not find/i.test(quote.error) ? "jupiter has no route for this coin right now" : quote.error);
  if (!buy) fees = V.split(+quote.otherAmountThreshold, broker, c.vault);
  if (broker && !bb && fees.broker < c.rentMin) { note = "the broker's wallet is empty and this fee is too small to open it, so it stays with you"; if (buy) { /* keep it */ } fees.broker = 0; broker = null; }
  if (c.vault && !vb && fees.holders < c.rentMin) throw new Error("the holders' vault isn't funded yet");
  const ix = await V.api("swap", "", { quoteResponse: quote, userPublicKey: payer }); if (ix.error) throw new Error(ix.error);
  const cb = (ix.computeBudgetInstructions || []).map(X.fromJup).map(i => { if (i.data[0] === 2) { const u = (i.data[1] | i.data[2] << 8 | i.data[3] << 16 | i.data[4] << 24) >>> 0; return X.cuLimit(Math.min(1400000, u + 40000)); } return i; });
  const ixs = cb.concat((ix.setupInstructions || []).map(X.fromJup), [X.fromJup(ix.swapInstruction)], ix.cleanupInstruction ? [X.fromJup(ix.cleanupInstruction)] : [], (ix.otherInstructions || []).map(X.fromJup));
  if (fees.holders) ixs.push(X.transfer(payer, c.vault, fees.holders)); if (fees.broker) ixs.push(X.transfer(payer, broker, fees.broker)); ixs.push(X.transfer(payer, c.tag, 0), X.memo("via:fill:" + (broker || "direct")));
  const altKeys = ix.addressLookupTableAddresses || []; const alts = altKeys.length ? (await V.rpc("getMultipleAccounts", [altKeys, { encoding: "base64" }])).value.map((a, i) => a ? { key: altKeys[i], addresses: X.altAddresses(X.b64d(a.data[0])) } : null).filter(Boolean) : [];
  const bh = (await V.rpc("getLatestBlockhash", [{ commitment: "confirmed" }])).value.blockhash, tx = X.wrap(X.v0(payer, ixs, bh, alts));
  if (tx.length > 1232) throw new Error("this route is too big for one transaction. try a smaller amount");
  return { tx, quote, fees, broker, note, swapIn }; };
// a plain SOL transfer (cash out)
V.buildSend = async (from, to, lamports) => { const bh = (await V.rpc("getLatestBlockhash", [{ commitment: "confirmed" }])).value.blockhash; return X.wrap(X.legacy(from, [X.transfer(from, to, lamports)], bh)); };

// ---------------------------------------------------------------- page chrome
V.boot = async page => {
  document.body.dataset.page = page; $$("[data-mark]").forEach(el => { el.innerHTML = V.MARK; });
  const top = $(".top"); if (top) { const sc = () => { top.classList.toggle("solid", scrollY > 20); const h = document.documentElement.scrollHeight - innerHeight; top.style.setProperty("--p", (h > 0 ? scrollY / h * 100 : 0) + "%"); }; addEventListener("scroll", sc, { passive: true }); sc();
    $$(".top .links a").forEach(a => { if (a.getAttribute("href") === location.pathname || (location.pathname.startsWith("/v/") && a.getAttribute("href") === "/trade")) a.classList.add("on"); }); }
  const mb = $(".burger"); if (mb) mb.onclick = () => document.body.classList.toggle("menu");
  await V.loadKey(); const m = V.store.get("mode"); if (m === "key" && V.key) V.use("key"); else document.dispatchEvent(new CustomEvent("via:wallet"));
  $$("[data-wallet]").forEach(b => { const paint = () => { b.innerHTML = V.addr ? '<i class="dot"></i>' + V.short(V.addr, 4) : "Connect"; b.classList.toggle("on", !!V.addr); }; paint(); document.addEventListener("via:wallet", paint);
    b.addEventListener("click", async () => { if (V.addr) { if (V.mode === "key") { location.href = "/key"; return; } if (b._arm) { V.disconnect(); V.toast("disconnected"); } else { b._arm = 1; V.toast("tap again to disconnect"); setTimeout(() => { b._arm = 0; }, 3000); } return; }
      try { await V.connect(); } catch (e) { if (e.message !== "cancelled") V.toast(e.message); } }); });
  if ("IntersectionObserver" in window) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }); $$(".rv").forEach(el => io.observe(el)); } else $$(".rv").forEach(el => el.classList.add("in"));
  document.addEventListener("click", e => { const c = e.target.closest("[data-copy]"); if (c) { e.preventDefault(); V.copy(c.dataset.copy); } const k = e.target.closest("[data-pal]"); if (k) { e.preventDefault(); V.palette(); } });
  if (page === "home" || page === "trade") V.tape();
  V.countTo = (el, to, fmt, ms) => { if (to == null || isNaN(to)) { el.textContent = "—"; return; } if (V.RM) { el.textContent = fmt(to); return; } const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0) / (ms || 1000)), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
};

// ---------------------------------------------------------------- ⌘K: coins, pages, addresses and signatures from anywhere
const PAGES = [["Home", "/home", "the station"], ["Trade", "/trade", "buy or sell any coin"], ["Get a link", "/broker", "become a broker"], ["Brokers", "/brokers", "the board"], ["Receipts", "/receipts", "every fill"], ["Holders", "/holders", "the holders' share"], ["Your key", "/key", "fund, export, cash out"], ["Docs", "/docs", "how it works"], ["Status", "/status", "every source, checked live"], ["The gate", "/", "the front door"]];
V.palette = () => { let m = $("#pal"); if (!m) { m = document.createElement("div"); m.id = "pal"; m.className = "modal pal"; m.innerHTML = '<div class="box"><div class="pin"><span class="dim">⌕</span><input placeholder="a coin, a page, an address or a signature" spellcheck="false" autocomplete="off"><kbd>esc</kbd></div><div class="pres"></div><div class="pfoot"><span>↑↓ move</span><span>↵ open</span><span>⌘K anywhere</span></div></div>'; document.body.appendChild(m);
    const inp = $("input", m), res = $(".pres", m); let items = [], sel = 0, qn = 0, MKT = null;
    const paint = () => { res.innerHTML = items.length ? items.map((it, i) => (it.h ? '<div class="ph">' + it.h + "</div>" : "") + '<a class="pi' + (i === sel ? " on" : "") + '" href="' + it.href + '" data-i="' + i + '">' + (it.ico || '<span class="ico">' + V.esc(it.t.replace(/^\$/, "").slice(0, 2)) + "</span>") + "<span><b>" + V.esc(it.t) + "</b><small>" + V.esc(it.s || "") + '</small></span><span class="pr">' + (it.r || "") + "</span></a>").join("") : '<div class="empty" style="margin:12px">nothing matches</div>'; const on = $(".pi.on", res); if (on) on.scrollIntoView({ block: "nearest" }); };
    const coin = (t, h) => ({ h, t: "$" + t.sym, s: t.name, href: "/trade?m=" + t.mint, r: V.usd(t.price) + (t.ch24h != null ? ' <span class="' + (t.ch24h >= 0 ? "buy" : "sell") + '">' + V.pct(t.ch24h, 1) + "</span>" : ""), ico: t.icon ? '<img class="ico" src="' + V.esc(t.icon) + '" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility=\'hidden\'">' : null });
    const run = async () => { const q = inp.value.trim(), my = ++qn; sel = 0; const pg = PAGES.filter(p => !q || (p[0] + " " + p[2]).toLowerCase().includes(q.toLowerCase())).map((p, i) => ({ h: i ? null : "Pages", t: p[0], s: p[2], href: p[1], ico: '<span class="ico">→</span>' }));
      if (/^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(q)) { items = [{ h: "Signature", t: "Check this receipt", s: V.short(q, 8), href: "/receipts?s=" + q, ico: '<span class="ico">✓</span>' }]; return paint(); }
      if (V.isAddr(q)) { items = [{ h: "Address", t: "Broker stats", s: V.short(q, 6), href: "/broker?w=" + q, ico: '<span class="ico">◎</span>' }, { t: "Its link", s: "/v/" + V.short(q, 6), href: "/v/" + q, ico: '<span class="ico">↗</span>' }, { t: "Trade it as a coin", s: "if it's a mint", href: "/trade?m=" + q, ico: '<span class="ico">⇄</span>' }]; return paint(); }
      if (!q) { if (!MKT) { const r = await V.api("market"); MKT = r.error ? [] : r.tokens.filter(V.meme); } if (my !== qn) return; items = pg.slice(0, 4).concat(MKT.slice(0, 6).map((t, i) => coin(t, i ? null : "Moving now"))); return paint(); }
      items = pg; paint(); const r = await V.api("search", "q=" + encodeURIComponent(q)); if (my !== qn) return; items = pg.concat((r.tokens || []).slice(0, 8).map((t, i) => coin(t, i ? null : "Coins"))); paint(); };
    let qt; inp.addEventListener("input", () => { clearTimeout(qt); qt = setTimeout(run, 160); });
    inp.addEventListener("keydown", e => { if (e.key === "ArrowDown") { sel = Math.min(items.length - 1, sel + 1); paint(); e.preventDefault(); } else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); paint(); e.preventDefault(); } else if (e.key === "Enter" && items[sel]) { location.href = items[sel].href; } else if (e.key === "Escape") m.classList.remove("on"); });
    res.addEventListener("pointermove", e => { const a = e.target.closest(".pi"); if (a && +a.dataset.i !== sel) { sel = +a.dataset.i; $$(".pi", res).forEach(x => x.classList.toggle("on", +x.dataset.i === sel)); } });
    m.addEventListener("click", e => { if (e.target === m) m.classList.remove("on"); }); m._run = run; }
  m.classList.add("on"); const inp = $("input", m); inp.value = ""; m._run(); setTimeout(() => inp.focus(), 30); };
addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); const m = $("#pal"); if (m && m.classList.contains("on")) m.classList.remove("on"); else V.palette(); } });
// ---------------------------------------------------------------- the tape: coins moving on Jupiter, under the nav
V.tape = async () => { const top = $(".top"); if (!top || $(".tape")) return; const t = document.createElement("div"); t.className = "tape"; t.innerHTML = '<div class="tt"></div>'; top.appendChild(t); document.body.classList.add("hastape");
  const fill = async () => { const r = await V.api("market"); if (r.error || !r.tokens) return; const ts = r.tokens.filter(V.meme).slice(0, 24); if (!ts.length) return;
    const row = ts.map(x => '<a href="/trade?m=' + x.mint + '"><b>$' + V.esc(x.sym) + "</b> " + V.usd(x.price) + ' <span class="' + ((x.ch24h || 0) >= 0 ? "buy" : "sell") + '">' + V.pct(x.ch24h, 1) + "</span></a>").join(""); $(".tt", t).innerHTML = row + row; $(".tt", t).style.animationDuration = (ts.length * 4) + "s"; };
  fill(); setInterval(() => { if (!document.hidden) fill(); }, 60000); };
// a fill as one line, used by every feed
V.fillRow = (f, o) => { o = o || {}; const coin = f.sym ? "$" + V.esc(f.sym) : V.short(f.mint);
  return '<a class="fr" href="/receipts?s=' + f.sig + '"><span class="t">' + V.ago(f.t) + '</span><span class="sd ' + f.side + '">' + f.side + '</span><span class="c">' + coin + '</span><span class="z">' + V.sol(f.size, 3) + '</span><span class="b">' + (f.broker ? "via " + V.short(f.broker) + ' <b class="y">+' + V.num(f.brokerFee, 5) + "</b>" : '<span class="dim">direct</span>') + '</span><span class="h">' + (f.holdersFee ? "holders +" + V.num(f.holdersFee, 5) : "") + "</span></a>"; };
})();
