// via · the route: trades from everywhere run into the station (the dot of the i), then split, one line to the broker, one to holders.
// Comets carry real trending tickers from Jupiter; a real fill on the record sends a bright one with its fee.
(function(){
const R = window.ViaRoute = {}; const Y = "#ffd60a";
// o: { station: () => ({ sx, sy, sr, F }) in canvas px, watch: element to re-measure on resize, holders: label under "holders", rate: comets per second }
R.mount = (cv, o) => { let rt;
  const x = cv.getContext("2d"), RM = matchMedia("(prefers-reduced-motion: reduce)").matches; let W, H, dpr, sx, sy, sr, F, ins = [], outs = [], cache = null, comets = [], pulses = [], last = performance.now(), run = true, labels = [];
  R.tickers = R.tickers || []; R.holders = o.holders || "0.5% · every 5 minutes";
  const seg = pts => { const s = []; let L = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); s.push([pts[i - 1], pts[i], L, l]); L += l; } return { pts, s, L }; };
  const at = (p, d) => { d = Math.max(0, Math.min(p.L, d)); for (const [a, b, off, l] of p.s) if (d <= off + l) { const k = l ? (d - off) / l : 0; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, (b[0] - a[0]) / (l || 1), (b[1] - a[1]) / (l || 1)]; } const e = p.s[p.s.length - 1]; return [e[1][0], e[1][1], 1, 0]; };
  function tr(c, pts){ c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length - 1; i++) c.arcTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 22); c.lineTo(...pts[pts.length - 1]); }
  function layout(){
    dpr = Math.min(2, devicePixelRatio || 1); const r = cv.getBoundingClientRect(); W = r.width; H = r.height; if (!W || !H) return; cv.width = W * dpr | 0; cv.height = H * dpr | 0;
    ({ sx, sy, sr, F } = o.station(r));
    const small = W < 760, endX = small ? W - 26 : Math.min(W - 120, sx + Math.max(380, W * .34)), fx = sx + (endX - sx) * .32, drop = small ? 90 : Math.min(190, H * .2);
    ins = []; const n = small ? 3 : 5; for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2, y0 = sy + k * (small ? 70 : 95) + (k > 0 ? 40 : 0), yy = sy + k * 7, bx = Math.max(40, sx - (small ? 150 : 320) - Math.abs(k) * 60);
      ins.push(seg(k === 0 ? [[-30, sy], [sx, sy]] : [[-30, y0], [bx, y0], [bx + Math.abs(y0 - yy), yy], [sx - sr - 6, yy]])); }
    outs = [seg([[sx, sy], [endX, sy]]), seg([[sx, sy], [fx, sy], [fx + drop, sy + drop], [endX, sy + drop]])];
    labels = [[endX, sy, "you", "0.5% · same transaction"], [endX, sy + drop, "holders", R.holders]];
    cache = document.createElement("canvas"); cache.width = cv.width; cache.height = cv.height; const c = cache.getContext("2d"); c.scale(dpr, dpr);
    const g = c.createRadialGradient(sx, sy, 0, sx, sy, Math.max(260, F * 1.2)); g.addColorStop(0, "rgba(255,214,10,.18)"); g.addColorStop(.5, "rgba(255,214,10,.04)"); g.addColorStop(1, "rgba(255,214,10,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const P = (pts, w, col, glow) => { c.save(); c.lineCap = "round"; c.lineJoin = "round"; if (glow) { c.lineWidth = w * 3; c.strokeStyle = "rgba(255,214,10,.1)"; c.filter = "blur(6px)"; tr(c, pts); c.stroke(); c.filter = "none"; c.shadowColor = col; c.shadowBlur = glow; } c.lineWidth = w; c.strokeStyle = col; tr(c, pts); c.stroke(); if (glow) { c.shadowBlur = 0; c.lineWidth = w * .34; c.strokeStyle = "#fff6c2"; tr(c, pts); c.stroke(); } c.restore(); };
    ins.forEach((p, i) => { const mid = i === (ins.length - 1) / 2; P(p.pts, mid ? 3.5 : 2.2, "rgba(244,242,236," + (mid ? .55 : .2) + ")"); if (p.pts.length > 2) { c.fillStyle = "#050506"; c.strokeStyle = "rgba(244,242,236,.4)"; c.lineWidth = 2; c.beginPath(); c.arc(p.pts[1][0] - 90, p.pts[1][1], 5, 0, 6.283); c.fill(); c.stroke(); } });
    outs.forEach(p => P(p.pts, 5, Y, 16));
    labels.forEach(([a, b, t, s]) => { c.save(); c.shadowColor = Y; c.shadowBlur = 14; c.fillStyle = "#050506"; c.strokeStyle = Y; c.lineWidth = 4; c.beginPath(); c.arc(a, b, 10, 0, 6.283); c.fill(); c.stroke(); c.restore(); c.fillStyle = Y; c.beginPath(); c.arc(a, b, 3.5, 0, 6.283); c.fill();
      if (!small) { c.font = "700 13px MO, monospace"; c.fillStyle = "#f4f2ec"; c.textAlign = "left"; c.fillText(t, a + 20, b - 3); c.font = "400 11.5px MO, monospace"; c.fillStyle = "#8d8a84"; c.fillText(s, a + 20, b + 14); } });
  }
  R.relayout = () => layout();
  function spawn(real, tick){ const p = real ? ins[(ins.length - 1) / 2] : ins[(Math.random() * ins.length) | 0]; if (!p) return; const t = tick || (real && real.sym) || (R.tickers.length ? R.tickers[(Math.random() * R.tickers.length) | 0] : null);
    comets.push({ p, d: 0, v: real ? 520 : 300 + Math.random() * 160, white: 1, real, t }); }
  R.fill = f => { if (!RM) spawn(f); }; R.spawn = t => { if (!RM) spawn(null, t); };
  function frame(now){ if (!run) return; const dt = Math.min(.05, (now - last) / 1000); last = now;
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); if (cache) x.drawImage(cache, 0, 0); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!RM && Math.random() < dt * (o.rate || 1.1)) spawn(null);
    comets = comets.filter(c => { c.d += c.v * dt; if (c.d >= c.p.L) { if (c.white) { pulses.push({ t: 0, real: c.real }); outs.forEach(op => comets.push({ p: op, d: 0, v: c.v * .9, white: 0, real: c.real })); } else if (c.real) pulses.push({ t: 0, at: at(c.p, c.p.L), real: c.real }); return false; }
      const [hx, hy, ux, uy] = at(c.p, c.d), len = c.real ? 120 : 70, g = x.createLinearGradient(hx - ux * len, hy - uy * len, hx, hy), col = c.white ? "rgba(255,255,255," : "rgba(255,246,194,";
      g.addColorStop(0, col + "0)"); g.addColorStop(1, col + (c.real ? 1 : .85) + ")"); x.save(); x.lineCap = "round"; x.lineWidth = c.real ? 4 : 3; x.strokeStyle = g; x.beginPath(); x.moveTo(hx - ux * len, hy - uy * len); x.lineTo(hx, hy); x.stroke();
      x.shadowColor = c.white ? "#fff" : Y; x.shadowBlur = c.real ? 22 : 12; x.fillStyle = "#fff"; x.beginPath(); x.arc(hx, hy, c.real ? 4.5 : 3.2, 0, 6.283); x.fill(); x.restore();
      if (c.white && c.t && W >= 560) { const k = c.d / c.p.L, a = Math.min(1, k * 4) * Math.min(1, (1 - k) * 5); x.font = "700 11px MO, monospace"; x.textAlign = "center"; x.fillStyle = "rgba(244,242,236," + (a * (c.real ? 1 : .75)) + ")"; x.fillText("$" + c.t, hx, hy - 12); }
      return true; });
    pulses = pulses.filter(p => { p.t += dt; const k = p.t / 1.4; if (k >= 1) return false; const [px, py] = p.at || [sx, sy]; x.strokeStyle = "rgba(255,214,10," + (1 - k) * (p.real ? .8 : .35) + ")"; x.lineWidth = p.real ? 2.5 : 1.5; x.beginPath(); x.arc(px, py, (p.at ? 12 : sr) + k * (p.real ? 120 : 70), 0, 6.283); x.stroke();
      if (p.at && p.real && p.real.brokerFee != null) { const v = p.at[1] > sy + 1 ? p.real.holdersFee : p.real.brokerFee; if (v) { x.font = "700 13px MO, monospace"; x.fillStyle = "rgba(255,214,10," + (1 - k) + ")"; x.textAlign = "right"; x.fillText("+" + v.toFixed(6) + " SOL", px - 18, py - 14 - k * 20); } } return true; });
    [[sr * 1.6, .34], [sr * 2.25, .17], [sr * 3, .08]].forEach(([r, a]) => { x.strokeStyle = "rgba(255,214,10," + a + ")"; x.lineWidth = 1.3; x.beginPath(); x.arc(sx, sy, r, 0, 6.283); x.stroke(); });
    x.save(); x.shadowColor = Y; x.shadowBlur = 40; x.fillStyle = Y; x.beginPath(); x.arc(sx, sy, sr, 0, 6.283); x.fill(); x.restore();
    const sg = x.createRadialGradient(sx - sr * .3, sy - sr * .4, 1, sx, sy, sr); sg.addColorStop(0, "#fff3a6"); sg.addColorStop(.6, Y); sg.addColorStop(1, "#e6b800"); x.fillStyle = sg; x.beginPath(); x.arc(sx, sy, sr, 0, 6.283); x.fill();
    x.fillStyle = "#050506"; x.beginPath(); x.arc(sx, sy, sr * .48, 0, 6.283); x.fill(); x.fillStyle = Y; x.beginPath(); x.arc(sx, sy, sr * .22, 0, 6.283); x.fill();
    requestAnimationFrame(frame); }
  const re = () => { clearTimeout(rt); rt = setTimeout(layout, 120); };
  Promise.all([document.fonts.load("900 100px MS"), document.fonts.load("700 13px MO")]).catch(() => {}).then(() => document.fonts.ready).then(() => { layout(); requestAnimationFrame(frame); setTimeout(layout, 600); });
  if (window.ResizeObserver && o.watch) new ResizeObserver(re).observe(o.watch); addEventListener("resize", re);
  document.addEventListener("visibilitychange", () => { run = !document.hidden; if (run) { last = performance.now(); requestAnimationFrame(frame); } });
  R.ready = () => !!cache; R.station = () => ({ sx, sy, sr }); return R; };
// the station for a DOM wordmark whose i is a dotless ı in Montserrat Black
R.fromWord = (cv, word, iota) => r => { const ir = iota.getBoundingClientRect(), F = parseFloat(getComputedStyle(word).fontSize), wr = word.getBoundingClientRect();
  word.style.setProperty("--sx", ((ir.left + ir.width / 2 - wr.left) / wr.width * 100) + "%"); return { sx: ir.left - r.left + ir.width / 2, sy: ir.top - r.top + .265 * F, sr: .103 * F, F }; };
})();
