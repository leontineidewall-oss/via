// via · a clean candle chart: price, volume, last price, and a crosshair that reads every candle
(function(){
const C = window.ViaChart = {};
C.mount = (box, o) => { o = o || {}; const cv = document.createElement("canvas"), tip = document.createElement("div"); tip.className = "ctip"; box.append(cv, tip);
  const x = cv.getContext("2d"); let data = [], mode = "candles", W = 0, H = 0, dpr = 1, hover = -1;
  const css = getComputedStyle(document.documentElement), UP = "#7ef0b0", DN = "#ff8f7e", Y = "#ffd60a";
  const fmt = v => v == null ? "—" : v >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : v >= 1 ? v.toFixed(3) : Number(v).toPrecision(4);
  const vfmt = v => v >= 1e6 ? (v / 1e6).toFixed(2) + "M" : v >= 1e3 ? (v / 1e3).toFixed(1) + "K" : v.toFixed(0);
  function size(){ dpr = Math.min(2, devicePixelRatio || 1); W = box.clientWidth; H = box.clientHeight; cv.width = W * dpr | 0; cv.height = H * dpr | 0; cv.style.width = W + "px"; cv.style.height = H + "px"; draw(); }
  const PAD = { l: 8, r: 64, t: 14, b: 22 };
  function geom(){ const n = data.length, pw = W - PAD.l - PAD.r, ph = (H - PAD.t - PAD.b) * .78, vh = (H - PAD.t - PAD.b) * .17, lo = Math.min(...data.map(d => d.l)), hi = Math.max(...data.map(d => d.h)), pad = (hi - lo) * .08 || hi * .02, mn = lo - pad, mx = hi + pad, vmx = Math.max(...data.map(d => d.v)) || 1, step = pw / Math.max(1, n);
    return { n, pw, ph, vh, mn, mx, vmx, step, X: i => PAD.l + step * (i + .5), Yp: v => PAD.t + (1 - (v - mn) / (mx - mn)) * ph, Yv: v => H - PAD.b - (v / vmx) * vh }; }
  function draw(){ x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H); if (!data.length) return; const g = geom();
    // grid and price axis
    x.font = "400 10.5px MO, monospace"; x.textAlign = "left"; x.textBaseline = "middle";
    for (let k = 0; k <= 4; k++) { const v = g.mn + (g.mx - g.mn) * (k / 4), y = g.Yp(v); x.strokeStyle = "rgba(244,242,236,.05)"; x.lineWidth = 1; x.beginPath(); x.moveTo(PAD.l, y); x.lineTo(W - PAD.r, y); x.stroke(); x.fillStyle = "#55534f"; x.fillText(fmt(v), W - PAD.r + 8, y); }
    // time axis
    x.textAlign = "center"; x.textBaseline = "alphabetic"; const span = (data[data.length - 1].t - data[0].t), days = span > 2 * 86400;
    for (let k = 0; k < 5; k++) { const i = Math.round((g.n - 1) * (k + .5) / 5), d = new Date(data[i].t * 1000); x.fillStyle = "#55534f"; x.fillText(days ? d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : d.toTimeString().slice(0, 5), g.X(i), H - 6); }
    // volume
    data.forEach((d, i) => { x.fillStyle = d.c >= d.o ? "rgba(126,240,176,.22)" : "rgba(255,143,126,.22)"; const y = g.Yv(d.v); x.fillRect(g.X(i) - Math.max(1, g.step * .32), y, Math.max(2, g.step * .64), H - PAD.b - y); });
    if (mode === "line") { const gr = x.createLinearGradient(0, PAD.t, 0, PAD.t + g.ph); gr.addColorStop(0, "rgba(255,214,10,.22)"); gr.addColorStop(1, "rgba(255,214,10,0)"); x.beginPath(); data.forEach((d, i) => i ? x.lineTo(g.X(i), g.Yp(d.c)) : x.moveTo(g.X(i), g.Yp(d.c))); x.lineTo(g.X(g.n - 1), PAD.t + g.ph); x.lineTo(g.X(0), PAD.t + g.ph); x.closePath(); x.fillStyle = gr; x.fill();
      x.beginPath(); data.forEach((d, i) => i ? x.lineTo(g.X(i), g.Yp(d.c)) : x.moveTo(g.X(i), g.Yp(d.c))); x.strokeStyle = Y; x.lineWidth = 2; x.lineJoin = "round"; x.stroke(); }
    else data.forEach((d, i) => { const up = d.c >= d.o, cx = g.X(i), bw = Math.max(1, g.step * .62); x.strokeStyle = x.fillStyle = up ? UP : DN; x.lineWidth = 1; x.beginPath(); x.moveTo(Math.round(cx) + .5, g.Yp(d.h)); x.lineTo(Math.round(cx) + .5, g.Yp(d.l)); x.stroke(); const y1 = g.Yp(Math.max(d.o, d.c)), y2 = g.Yp(Math.min(d.o, d.c)); x.fillRect(cx - bw / 2, y1, bw, Math.max(1, y2 - y1)); });
    // last price
    const last = data[data.length - 1], ly = g.Yp(last.c); x.setLineDash([3, 4]); x.strokeStyle = "rgba(255,214,10,.7)"; x.lineWidth = 1; x.beginPath(); x.moveTo(PAD.l, ly); x.lineTo(W - PAD.r, ly); x.stroke(); x.setLineDash([]);
    x.fillStyle = Y; x.fillRect(W - PAD.r + 2, ly - 9, PAD.r - 4, 18); x.fillStyle = "#050506"; x.font = "700 10.5px MO, monospace"; x.textAlign = "left"; x.textBaseline = "middle"; x.fillText(fmt(last.c), W - PAD.r + 7, ly);
    // crosshair
    if (hover >= 0 && hover < g.n) { const d = data[hover], cx = g.X(hover); x.strokeStyle = "rgba(244,242,236,.25)"; x.setLineDash([2, 3]); x.beginPath(); x.moveTo(cx, PAD.t); x.lineTo(cx, H - PAD.b); x.stroke(); x.setLineDash([]);
      x.fillStyle = "#fff"; x.beginPath(); x.arc(cx, g.Yp(d.c), 3, 0, 6.283); x.fill(); const ch = d.o ? (d.c / d.o - 1) * 100 : 0;
      tip.innerHTML = new Date(d.t * 1000).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) + "  <b>O</b> " + fmt(d.o) + " <b>H</b> " + fmt(d.h) + " <b>L</b> " + fmt(d.l) + " <b>C</b> " + fmt(d.c) + ' <span class="' + (ch >= 0 ? "buy" : "sell") + '">' + (ch >= 0 ? "+" : "") + ch.toFixed(2) + "%</span> · vol $" + vfmt(d.v); tip.style.opacity = 1; }
    else { const f = data[0], ch = f.o ? (last.c / f.o - 1) * 100 : 0; tip.innerHTML = '<b>last</b> ' + fmt(last.c) + ' <span class="' + (ch >= 0 ? "buy" : "sell") + '">' + (ch >= 0 ? "+" : "") + ch.toFixed(2) + "%</span> over this view" + (o.source ? ' <span class="dim">· ' + o.source() + "</span>" : ""); tip.style.opacity = 1; } }
  cv.addEventListener("pointermove", e => { if (!data.length) return; const r = cv.getBoundingClientRect(), g = geom(); hover = Math.max(0, Math.min(g.n - 1, Math.floor((e.clientX - r.left - PAD.l) / g.step))); draw(); });
  cv.addEventListener("pointerleave", () => { hover = -1; draw(); });
  if (window.ResizeObserver) new ResizeObserver(size).observe(box); addEventListener("resize", size); size();
  return { set(d){ data = d || []; hover = -1; draw(); }, mode(m){ mode = m; draw(); }, get n(){ return data.length; } }; };
})();
