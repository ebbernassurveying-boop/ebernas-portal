/* Ruta sa kalsada: offline na graph mula sa OpenStreetMap, at pagbasa ng sagot ng OSRM. Walang galaw sa screen dito. */
(function (root) {
  'use strict';
  const V = { motorway: 80, trunk: 55, primary: 50, secondary: 42, tertiary: 35, unclassified: 25, residential: 20, living_street: 10, service: 12, track: 8, road: 20 };
  const KEYS = Object.keys(V), rad = Math.PI / 180;
  const D = (a, b) => { const s = Math.cos((a[0] + b[0]) / 2 * rad), x = (b[1] - a[1]) * s * 111320, y = (b[0] - a[0]) * 110600; return Math.hypot(x, y); };
  const brg = (a, b) => Math.atan2((b[1] - a[1]) * Math.cos(a[0] * rad), b[0] - a[0]) / rad;
  const turnOf = (a, b) => ((b - a + 540) % 360) - 180;
  const query = b => `[out:json][timeout:90];way[highway~"^(${KEYS.join('|')}|(motorway|trunk|primary|secondary|tertiary)_link)$"][access!~"^(private|no)$"][motor_vehicle!~"^(private|no)$"](${b.map(x => x.toFixed(4)).join(',')});out body qt;>;out skel qt;`;

  function compact(j, id, box) {
    const ix = new Map(), lat = [], lon = [], names = [''], nix = new Map([['', 0]]), ways = [];
    for (const e of j.elements) if (e.type === 'node') { ix.set(e.id, lat.length); lat.push(e.lat); lon.push(e.lon); }
    for (const e of j.elements) if (e.type === 'way') {
      const t = e.tags || {}, k = KEYS.indexOf(String(t.highway).replace('_link', '')), n = e.nodes.map(x => ix.get(x)); if (k < 0) continue;
      const nm = String(t.name || t.ref || '').slice(0, 80); if (!nix.has(nm)) { nix.set(nm, names.length); names.push(nm); }
      const ra = t.junction === 'roundabout' || t.junction === 'circular', one = t.oneway === '-1' ? -1 : t.oneway === 'yes' || t.oneway === '1' || (ra && t.oneway !== 'no') || (t.highway === 'motorway' && t.oneway !== 'no') ? 1 : 0;
      let run = []; const push = () => { if (run.length > 1) ways.push({ k, one, ra: ra ? 1 : 0, nm: nix.get(nm), n: run }); run = []; };
      for (const x of n) x === undefined ? push() : run.push(x); push();
    }
    return { id, box, at: Date.now(), lat, lon, names, ways };
  }
  function graph(a) {
    if (a.adj) return a; const adj = Array.from({ length: a.lat.length }, () => []), nb = Array.from({ length: a.lat.length }, () => new Set()); let vmax = 10;
    a.ways.forEach((w, wi) => { const v = V[KEYS[w.k]] / 3.6; vmax = Math.max(vmax, v); for (let i = 1; i < w.n.length; i++) { const p = w.n[i - 1], q = w.n[i]; if (p === q) continue; const d = D([a.lat[p], a.lon[p]], [a.lat[q], a.lon[q]]); if (w.one >= 0) adj[p].push([q, d / v, wi]); if (w.one <= 0) adj[q].push([p, d / v, wi]); nb[p].add(q); nb[q].add(p); } });
    Object.defineProperties(a, { adj: { value: adj }, deg: { value: nb.map(s => s.size) }, vmax: { value: vmax } }); return a;
  }
  function snap(a, p, max) {
    let best = null, bd = max; const cx = Math.cos(p[0] * rad) * 111320, cy = 110600, lim = max / 110600, limx = max / cx;
    a.ways.forEach((w, wi) => { for (let i = 1; i < w.n.length; i++) {
      const s = w.n[i - 1], e = w.n[i], y1 = a.lat[s] - p[0], y2 = a.lat[e] - p[0]; if ((y1 > lim && y2 > lim) || (y1 < -lim && y2 < -lim)) continue; const x1 = a.lon[s] - p[1], x2 = a.lon[e] - p[1]; if ((x1 > limx && x2 > limx) || (x1 < -limx && x2 < -limx)) continue;
      const X1 = x1 * cx, Y1 = y1 * cy, dx = (x2 - x1) * cx, dy = (y2 - y1) * cy, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(X1 * dx + Y1 * dy) / L)) : 0, d = Math.hypot(X1 + t * dx, Y1 + t * dy);
      if (d < bd) { bd = d; best = { w: wi, s, e, t, d, p: [a.lat[s] + t * (a.lat[e] - a.lat[s]), a.lon[s] + t * (a.lon[e] - a.lon[s])] }; }
    } }); return best;
  }
  function find(a, from, to, maxA = 400, maxB = 3000) {
    const A = snap(a, from, maxA), B = snap(a, to, maxB); if (!A || !B) return null; graph(a);
    const N = a.lat.length, S = N, T = N + 1, P = i => i === S ? A.p : i === T ? B.p : [a.lat[i], a.lon[i]], spd = w => V[KEYS[a.ways[w].k]] / 3.6;
    const start = [], end = new Map(), wa = a.ways[A.w], wb = a.ways[B.w];
    if (wa.one >= 0) start.push([A.e, D(A.p, P(A.e)) / spd(A.w), A.w]); if (wa.one <= 0) start.push([A.s, D(A.p, P(A.s)) / spd(A.w), A.w]);
    if (wb.one >= 0) end.set(B.s, D(P(B.s), B.p) / spd(B.w)); if (wb.one <= 0) end.set(B.e, D(P(B.e), B.p) / spd(B.w));
    if (A.w === B.w && A.s === B.s && A.e === B.e && ((B.t >= A.t && wa.one >= 0) || (B.t <= A.t && wa.one <= 0))) start.push([T, D(A.p, B.p) / spd(A.w), A.w]);
    const g = new Float64Array(N + 2).fill(Infinity), pv = new Int32Array(N + 2).fill(-1), pw = new Int32Array(N + 2).fill(-1), done = new Uint8Array(N + 2), h = [];
    const up = (f, i) => { h.push([f, i]); let c = h.length - 1; while (c) { const p = (c - 1) >> 1; if (h[p][0] <= h[c][0]) break; [h[p], h[c]] = [h[c], h[p]]; c = p; } };
    const pop = () => { const r = h[0], l = h.pop(); if (h.length) { h[0] = l; let p = 0; for (;;) { let c = 2 * p + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[p][0] <= h[c][0]) break; [h[p], h[c]] = [h[c], h[p]]; p = c; } } return r; };
    g[S] = 0; up(0, S);
    while (h.length) { const [, u] = pop(); if (done[u]) continue; done[u] = 1; if (u === T) break;
      const rel = (v, c, w) => { const n = g[u] + c; if (n < g[v]) { g[v] = n; pv[v] = u; pw[v] = w; up(n + D(P(v), B.p) / a.vmax * .98, v); } };
      if (u === S) for (const [v, c, w] of start) rel(v, c, w); else { for (const [v, c, w] of a.adj[u]) rel(v, c, w); if (end.has(u)) rel(T, end.get(u), B.w); } }
    if (g[T] === Infinity) return null;
    const ids = [], ws = []; for (let u = T; u !== -1; u = pv[u]) { ids.push(u); ws.push(pw[u]); } ids.reverse(); ws.reverse();
    const pts = ids.map(P), r = finish(pts, g[T], 'offline'), nm = i => a.names[a.ways[ws[i]].nm];
    const at = (i, dir) => { let j = i, d = 0; while (j + dir >= 0 && j + dir < pts.length && d < 15) { d += D(pts[j], pts[j + dir]); j += dir; } return pts[j]; };
    for (let i = 1; i < pts.length - 1; i++) {
      const inR = a.ways[ws[i]].ra, outR = a.ways[ws[i + 1]].ra;
      if (!inR && outR) { let n = 0, j = i + 1; while (j < pts.length - 1 && a.ways[ws[j]].ra) { if (a.deg[ids[j]] > 2) n++; if (!a.ways[ws[j + 1]].ra) break; j++; } r.steps.push({ at: r.cum[i], m: 'rotonda', x: Math.max(1, n), nm: j < pts.length - 1 ? nm(j + 1) : '' }); i = j; continue; }
      if (a.deg[ids[i]] < 3) continue; const t = turnOf(brg(at(i, -1), pts[i]), brg(pts[i], at(i, 1))), k = Math.abs(t); if (k < 35) continue;
      r.steps.push({ at: r.cum[i], m: k > 160 ? 'uturn' : (k > 115 ? 'sharp ' : k < 50 ? 'slight ' : '') + (t < 0 ? 'left' : 'right'), nm: nm(i + 1) });
    }
    return r;
  }
  function finish(pts, dur, src) { const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + D(pts[i - 1], pts[i])); return { pts, cum, len: cum[cum.length - 1], dur, src, steps: [] }; }
  function osrm(j) {
    if (j.code !== 'Ok' || !j.routes || !j.routes[0]) return null; const R = j.routes[0], pts = [], mk = [];
    for (const l of R.legs) for (const s of l.steps) { mk.push([Math.max(0, pts.length - 1), s]); for (const c of s.geometry.coordinates) { const p = [c[1], c[0]], q = pts[pts.length - 1]; if (!q || q[0] !== p[0] || q[1] !== p[1]) pts.push(p); } }
    if (pts.length < 2) return null; const r = finish(pts, R.duration, 'online');
    for (const [i, s] of mk) { const m = s.maneuver, t = m.type, d = m.modifier || 'straight', nm = String(s.name || s.ref || '').slice(0, 80); if (/^(depart|arrive|exit )/.test(t) || t === 'notification') continue;
      if (/^(roundabout|rotary)$/.test(t)) { r.steps.push({ at: r.cum[i], m: 'rotonda', x: m.exit || 1, nm }); continue; } if (d === 'straight' || (t === 'new name' && /slight/.test(d))) continue; r.steps.push({ at: r.cum[i], m: d, nm }); }
    return r;
  }
  function locate(r, p, prog = 0) {
    const scan = (lo, hi) => { let b = { d: Infinity, at: 0 }; const cx = Math.cos(p[0] * rad) * 111320, cy = 110600; for (let i = 1; i < r.pts.length; i++) { if (r.cum[i] < lo || r.cum[i - 1] > hi) continue; const A = r.pts[i - 1], B = r.pts[i], X = (A[1] - p[1]) * cx, Y = (A[0] - p[0]) * cy, dx = (B[1] - A[1]) * cx, dy = (B[0] - A[0]) * cy, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(X * dx + Y * dy) / L)) : 0, d = Math.hypot(X + t * dx, Y + t * dy); if (d < b.d) b = { d, at: r.cum[i - 1] + t * (r.cum[i] - r.cum[i - 1]), i, p: [A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1])] }; } return b; };
    const n = scan(prog - 40, prog + 800); return n.d < 45 ? n : scan(-1, Infinity);
  }
  const FIL = { left: 'Kumaliwa', right: 'Kumanan', 'slight left': 'Bahagyang kumaliwa', 'slight right': 'Bahagyang kumanan', 'sharp left': 'Matalas na kumaliwa', 'sharp right': 'Matalas na kumanan', uturn: 'Mag-U-turn', straight: 'Dumiretso' };
  const EN = { left: 'Turn left', right: 'Turn right', 'slight left': 'Keep left', 'slight right': 'Keep right', 'sharp left': 'Sharp left', 'sharp right': 'Sharp right', uturn: 'Make a U-turn', straight: 'Go straight' };
  const phrase = (s, en) => s.m === 'rotonda' ? (en ? `At the roundabout, take exit ${s.x}` : `Sa rotonda, lumabas sa ika-${s.x} labasan`) + (s.nm ? (en ? ' to ' : ' papuntang ') + s.nm : '') : ((en ? EN : FIL)[s.m] || (en ? EN : FIL).straight) + (s.nm ? (en ? ' onto ' : ' sa ') + s.nm : '');
  const angle = m => ({ left: -90, right: 90, 'slight left': -40, 'slight right': 40, 'sharp left': -135, 'sharp right': 135, uturn: 180, rotonda: 45 })[m] || 0;
  root.Roads = { query, compact, find, osrm, locate, phrase, angle, KEYS, D };
})(globalThis);
