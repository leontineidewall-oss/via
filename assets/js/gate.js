// via · the gate. The name in dots, the station as the dot of its i, real coins streaming in and splitting out.
// The dots lift under your pointer, a tap sends a trade, typing v-i-a sends a rush, enter goes home.
(function(){
const V = VIA, $ = V.$; document.body.dataset.page = "gate";
const cv = $("#dots"), x = cv.getContext("2d"), RM = V.RM; let W = 0, H = 0, dpr = 1, dots = [], cache = null, mx = -999, my = -999, t0 = performance.now(), intro = true, ST = { sx: 0, sy: 0, sr: 10, F: 100 }, base = 0, capH = 0;
try { if (sessionStorage.getItem("via:gate") === "1" || RM) intro = false; sessionStorage.setItem("via:gate", "1"); } catch (e) {}
function layout(){
  dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * dpr | 0; cv.height = H * dpr | 0;
  const FS = Math.min(W * .34, H * .42), sp = -.055 * FS; base = H * .5 + FS * .3; capH = FS * .72;
  const o = document.createElement("canvas"); o.width = W; o.height = H; const ox = o.getContext("2d"); ox.font = "900 " + FS + "px MS, Montserrat, sans-serif"; ox.fillStyle = "#fff";
  const parts = ["v", "ı", "a"], ws = parts.map(p => ox.measureText(p).width), total = ws.reduce((a, b) => a + b, 0) + sp * 2; let px = W / 2 - total / 2, ix = 0;
  parts.forEach((p, i) => { ox.fillText(p, px, base); if (i === 1) ix = px + ws[i] / 2; px += ws[i] + sp; });
  ST = { sx: ix, sy: base - .703 * FS, sr: .103 * FS, F: FS };
  const img = ox.getImageData(0, 0, W, H).data, step = Math.max(4, FS / 52), r = step * .4; dots = [];
  for (let yy = 0; yy < H; yy += step) for (let xx = 0; xx < W; xx += step) if (img[((yy | 0) * W + (xx | 0)) * 4 + 3] > 140) dots.push({ x: xx, y: yy, r, sx: Math.random() * W, sy: Math.random() * H });
  // the still part: a dot floor and the letters' depth
  cache = document.createElement("canvas"); cache.width = cv.width; cache.height = cv.height; const c = cache.getContext("2d"); c.scale(dpr, dpr);
  const hz = base + FS * .08; for (let rr = 0; rr < 24; rr++) { const k = rr / 23, y = hz + Math.pow(k, 1.7) * (H - hz), s2 = 9 + k * 22, a = .03 + k * .08; for (let xx = -((rr * 7) % s2); xx < W; xx += s2) { const dx = (xx - W / 2) / (W / 2); c.fillStyle = "rgba(225,222,214," + a * (1 - Math.abs(dx) * .6) + ")"; c.fillRect(xx, y, .8 + k * 1.4, .8 + k * 1.4); } }
  for (let k = 9; k >= 1; k--) { c.fillStyle = "rgb(" + (13 + k * 1.4 | 0) + "," + (13 + k * 1.4 | 0) + "," + (15 + k * 1.4 | 0) + ")"; dots.forEach(d => { c.beginPath(); c.arc(d.x + k * r * .25, d.y + k * r * .34, r, 0, 6.283); c.fill(); }); }
  dots.forEach(d => { const ry = 2 * base + 6 - d.y, f = 1 - (ry - base) / (capH * .45); if (f > 0) { c.fillStyle = "rgba(225,222,214," + f * f * .1 + ")"; c.beginPath(); c.arc(d.x, ry, r * .9, 0, 6.283); c.fill(); } });
  if (route && route.relayout) route.relayout();
}
let route = null;
document.fonts.load("900 100px MS").catch(() => {}).then(() => { layout();
  route = ViaRoute.mount($("#route"), { station: () => ST, holders: "starts with $VIA", rate: 1.7 }); requestAnimationFrame(frame); });
let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(layout, 120); });
addEventListener("pointermove", e => { mx = e.clientX; my = e.clientY; }, { passive: true });
function frame(now){ x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
  const k = intro ? Math.min(1, (now - t0) / 1600) : 1, e = 1 - Math.pow(1 - k, 3); if (k >= 1 && cache) x.drawImage(cache, 0, 0); x.setTransform(dpr, 0, 0, dpr, 0, 0);
  const lens = 120;
  for (const d of dots) { const px = d.sx + (d.x - d.sx) * e, py = d.sy + (d.y - d.sy) * e, dd = Math.hypot(px - mx, py - my), t = (py - (base - capH)) / capH, v = Math.round(250 - t * 60); let rr = d.r, col = "rgb(" + v + "," + v + "," + Math.max(0, v - 6) + ")";
    if (dd < lens) { const q = 1 - dd / lens; rr = d.r * (1 + q * .9); col = "rgb(255," + Math.round(v - q * 40) + "," + Math.round(v - q * 230) + ")"; }
    x.fillStyle = col; x.beginPath(); x.arc(px, py - (dd < lens ? (1 - dd / lens) * 3 : 0), rr, 0, 6.283); x.fill(); }
  $("#route").style.opacity = e; requestAnimationFrame(frame); }
// the live line
let seen = null;
async function line(){ const [c, m, f] = await Promise.all([V.api("config"), V.api("market"), V.api("fills", "n=10")]); const g = $("#gline");
  if (m && m.tokens && route) ViaRoute.tickers = m.tokens.filter(V.meme).map(t => t.sym).slice(0, 40);
  if (c.error && m.error) { g.textContent = "the chain is quiet right now"; return; }
  g.innerHTML = (c.sol ? "SOL " + V.usd(c.sol) + " <b>·</b> " : "") + (m.tokens ? m.tokens.filter(V.meme).length + " coins moving on Jupiter <b>·</b> " : "") + (f && f.live ? V.num(f.total, 0) + " fills on record" : "the record is warming up");
  if (f && f.fills) { if (seen && route) f.fills.filter(z => !seen.has(z.sig)).slice(0, 3).forEach((z, i) => setTimeout(() => ViaRoute.fill(z), i * 600)); seen = new Set(f.fills.map(z => z.sig)); } }
line(); setInterval(() => { if (!document.hidden) line(); }, 20000);
// touch it
addEventListener("pointerdown", e => { if (e.target.closest("a,button")) return; ViaRoute.spawn && ViaRoute.spawn(); });
let typed = ""; addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); dive(); return; } typed = (typed + e.key.toLowerCase()).slice(-3);
  if (typed === "via") { for (let i = 0; i < 7; i++) setTimeout(() => ViaRoute.spawn && ViaRoute.spawn(), i * 160); typed = ""; } });
function dive(){ if (document.body.classList.contains("dive")) return; document.body.classList.add("dive"); setTimeout(() => { location.href = "/home"; }, RM ? 0 : 700); }
$("#enter").addEventListener("click", e => { e.preventDefault(); dive(); });
$("#enter").addEventListener("pointerenter", () => { ViaRoute.spawn && ViaRoute.spawn(); });
})();
