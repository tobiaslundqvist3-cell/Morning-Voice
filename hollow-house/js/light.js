'use strict';
// ── Light: visibility polygons against walls, additive overlap, calm flicker ─────
// Each light is clipped to what it can actually see, so light never leaks through walls.
// Lights are summed: two torches side by side make one larger, brighter pool.

const Light = (() => {
  let canvas, ctx, memC, memX;
  let segs = [], room = null;
  const API = {};

  API.init = function (w, h) { [canvas, ctx] = makeCanvas(w, h); };
  API.resize = function (w, h) { canvas.width = w; canvas.height = h; ctx.imageSmoothingEnabled = false; };
  API.canvas = () => canvas;

  API.build = function (R) {
    room = R;
    const W = R.w, H = R.h, s = R.lightSolid;
    const solid = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? 1 : s[y * W + x];
    segs = [];
    // horizontal edges, merged along runs
    for (let y = 0; y <= H; y++) {
      let run = null, runDir = 0;
      for (let x = 0; x <= W; x++) {
        const a = x < W ? solid(x, y - 1) : 0, b = x < W ? solid(x, y) : 0;
        const dir = x < W && a !== b ? (a ? 1 : -1) : 0;
        if (dir !== runDir) { if (run) segs.push([run * TILE, y * TILE, x * TILE, y * TILE]); run = dir ? x : null; runDir = dir; }
      }
    }
    for (let x = 0; x <= W; x++) {
      let run = null, runDir = 0;
      for (let y = 0; y <= H; y++) {
        const a = y < H ? solid(x - 1, y) : 0, b = y < H ? solid(x, y) : 0;
        const dir = y < H && a !== b ? (a ? 1 : -1) : 0;
        if (dir !== runDir) { if (run !== null) segs.push([x * TILE, run * TILE, x * TILE, y * TILE]); run = dir ? y : null; runDir = dir; }
      }
    }
    [memC, memX] = makeCanvas(W, H);
  };

  // ray from (ox,oy) in direction (dx,dy); nearest t among segments
  function cast(ox, oy, dx, dy, list, maxT) {
    let best = maxT;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      const sx = s[2] - s[0], sy = s[3] - s[1];
      const den = dx * sy - dy * sx;
      if (Math.abs(den) < 1e-9) continue;
      const qx = s[0] - ox, qy = s[1] - oy;
      const t = (qx * sy - qy * sx) / den;
      if (t < 0 || t >= best) continue;
      const u = (qx * dy - qy * dx) / den;
      if (u < -1e-6 || u > 1 + 1e-6) continue;
      best = t;
    }
    return best;
  }

  API.poly = function (L) {
    const R = L.r * 1.05;
    const list = [];
    for (const s of segs) {
      const minx = Math.min(s[0], s[2]), maxx = Math.max(s[0], s[2]), miny = Math.min(s[1], s[3]), maxy = Math.max(s[1], s[3]);
      if (maxx < L.x - R || minx > L.x + R || maxy < L.y - R || miny > L.y + R) continue;
      list.push(s);
    }
    const angles = [];
    for (const s of list) for (const [px, py] of [[s[0], s[1]], [s[2], s[3]]]) {
      const a = Math.atan2(py - L.y, px - L.x);
      angles.push(a - 0.0008, a + 0.0008);
    }
    for (let i = 0; i < 24; i++) angles.push(-Math.PI + (i / 24) * TAU);
    angles.sort((a, b) => a - b);
    const pts = [];
    for (const a of angles) {
      const dx = Math.cos(a), dy = Math.sin(a);
      const t = cast(L.x, L.y, dx, dy, list, R);
      pts.push(L.x + dx * t, L.y + dy * t);
    }
    L.poly = pts; L.px = L.x; L.py = L.y; L.pr = L.r;
    return pts;
  };

  // line of sight on the light grid (for gameplay queries)
  API.los = function (x0, y0, x1, y1) {
    if (!room) return true;
    const W = room.w, s = room.lightSolid;
    const d = dist(x0, y0, x1, y1), steps = Math.ceil(d / 5);
    for (let i = 1; i < steps; i++) {
      const t = i / steps, x = Math.floor((x0 + (x1 - x0) * t) / TILE), y = Math.floor((y0 + (y1 - y0) * t) / TILE);
      if (x < 0 || y < 0 || x >= W || y >= room.h || s[y * W + x]) return false;
    }
    return true;
  };

  const fall = d => { const k = 1 - d * d; return k <= 0 ? 0 : k * k; }; // smooth, believable falloff
  // light intensity at a world point, summing every light that can see it
  API.at = function (x, y, lights, exclude) {
    let sum = 0;
    for (const L of lights) {
      if (L === exclude || L.i <= 0) continue;
      const d = dist(x, y, L.x, L.y);
      if (d >= L.r) continue;
      if (!API.los(L.x, L.y, x, y)) continue;
      sum += fall(d / L.r) * L.i;
    }
    return sum;
  };

  // Paint the light map: dark ambient, remembered rooms a whisper lighter, then every light additively.
  API.render = function (cam, lights, t, ambient) {
    const w = canvas.width, h = canvas.height;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = ambient || '#05050b'; ctx.fillRect(0, 0, w, h);
    // remembered geometry: what has been seen stays faintly mapped in the mind's eye
    if (room && memC && !room.dark) {
      const img = memX.createImageData(room.w, room.h), d = img.data;
      for (let i = 0; i < room.w * room.h; i++) { const e = room.explored[i]; d[i * 4] = 22 * e; d[i * 4 + 1] = 26 * e; d[i * 4 + 2] = 48 * e; d[i * 4 + 3] = 255; }
      memX.putImageData(img, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(memC, -cam.x, -cam.y, room.w * TILE, room.h * TILE);
      ctx.imageSmoothingEnabled = false;
    }
    ctx.globalCompositeOperation = 'lighter';
    for (const L of lights) {
      if (L.i <= 0.01) continue;
      const fl = L.steady ? 0 : flick(t, L.seed);
      const r = L.r * (1 + fl * 0.025), inten = L.i * (1 + fl * 0.05);
      const sx = L.x - cam.x, sy = L.y - cam.y;
      if (sx + r < 0 || sy + r < 0 || sx - r > w || sy - r > h) continue;
      if (!L.poly || L.px !== L.x || L.py !== L.y || Math.abs(L.pr - L.r) > 2) API.poly(L);
      ctx.save();
      ctx.beginPath();
      const p = L.poly;
      ctx.moveTo(p[0] - cam.x, p[1] - cam.y);
      for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i] - cam.x, p[i + 1] - cam.y);
      ctx.closePath(); ctx.clip();
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
      const [cr, cg, cb] = L.color || [255, 206, 150];
      const a = Math.min(1, inten);
      g.addColorStop(0, `rgba(${cr},${cg},${cb},${a})`);
      g.addColorStop(0.2, `rgba(${cr},${cg * 0.97 | 0},${cb * 0.92 | 0},${a * 0.95})`);
      g.addColorStop(0.42, `rgba(${cr * 0.95 | 0},${cg * 0.84 | 0},${cb * 0.72 | 0},${a * 0.72})`);
      g.addColorStop(0.62, `rgba(${cr * 0.8 | 0},${cg * 0.62 | 0},${cb * 0.5 | 0},${a * 0.42})`);
      g.addColorStop(0.8, `rgba(${cr * 0.55 | 0},${cg * 0.38 | 0},${cb * 0.34 | 0},${a * 0.16})`);
      g.addColorStop(0.92, `rgba(${cr * 0.35 | 0},${cg * 0.22 | 0},${cb * 0.25 | 0},${a * 0.05})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      ctx.restore();
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  // mark tiles as explored where light reaches
  API.explore = function (lights) {
    if (!room) return;
    const W = room.w, H = room.h;
    for (const L of lights) {
      if (L.i < 0.3) continue;
      const r = L.r * 0.8, x0 = Math.max(0, Math.floor((L.x - r) / TILE)), x1 = Math.min(W - 1, Math.floor((L.x + r) / TILE));
      const y0 = Math.max(0, Math.floor((L.y - r) / TILE)), y1 = Math.min(H - 1, Math.floor((L.y + r) / TILE));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const cx = x * TILE + 8, cy = y * TILE + 8, d = dist(cx, cy, L.x, L.y);
        if (d > r) continue;
        const v = Math.min(1, fall(d / L.r) * L.i * 2.2);
        if (v <= room.explored[y * W + x]) continue;
        // a wall tile is seen if its face or the floor next to it is visible
        if (API.los(L.x, L.y, cx, cy) || API.los(L.x, L.y, cx, cy + 9) || API.los(L.x, L.y, cx + (L.x > cx ? 9 : -9), cy)) room.explored[y * W + x] = v;
      }
    }
  };
  return API;
})();
