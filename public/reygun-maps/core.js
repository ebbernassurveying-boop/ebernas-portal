/* Mga kalkulasyon at pagbasa ng KML. Walang galaw sa screen dito. */
(function (root) {
  'use strict';
  const rad = Math.PI / 180;
  const TW = { PRS92: '-127.62,-67.24,-47.04,-3.068,4.903,1.578,-1.06', LUZ: '-133,-77,-51' };
  const CM = { 1: 117, 2: 119, 3: 121, 4: 123, 5: 125 };
  const def = (datum, zone) => `+proj=tmerc +lat_0=0 +lon_0=${CM[zone]} +k=0.99995 +x_0=500000 +y_0=0 +ellps=clrk66 +towgs84=${TW[datum]} +units=m +no_defs`;
  const toPTM = (lat, lon, datum, zone) => { const [e, n] = root.proj4('WGS84', def(datum, zone), [lon, lat]); return { n, e }; };
  const fromPTM = (n, e, datum, zone) => { const [lon, lat] = root.proj4(def(datum, zone), 'WGS84', [e, n]); return { lat, lon }; };

  function scale(lat) {
    const a = 6378137, e2 = 0.00669437999014, W = Math.sqrt(1 - e2 * Math.sin(lat * rad) ** 2);
    return { x: rad * a / W * Math.cos(lat * rad), y: rad * a * (1 - e2) / W ** 3 };
  }
  function vec(a, b) {
    const s = scale((a.lat + b.lat) / 2), dx = (b.lon - a.lon) * s.x, dy = (b.lat - a.lat) * s.y;
    return { d: Math.hypot(dx, dy), az: (Math.atan2(dx, dy) / rad + 360) % 360 };
  }
  function quad(az) {
    const ns = az <= 90 || az >= 270 ? 'N' : 'S', ew = az <= 180 ? 'E' : 'W';
    let t = az <= 90 ? az : az <= 180 ? 180 - az : az <= 270 ? az - 180 : 360 - az;
    let m = Math.round(t * 60); return `${ns} ${Math.floor(m / 60)}° ${String(m % 60).padStart(2, '0')}' ${ew}`;
  }
  const dist = m => m < 100 ? m.toFixed(1) + ' m' : m < 1000 ? Math.round(m) + ' m' : m < 1e5 ? (m / 1000).toFixed(2) + ' km' : Math.round(m / 1000).toLocaleString('en-US') + ' km';
  function area(r) {
    const s = scale(r[0][0]); let t = 0;
    for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; t += (p[1] - r[0][1]) * (q[0] - r[0][0]) - (q[1] - r[0][1]) * (p[0] - r[0][0]); }
    return Math.abs(t / 2 * s.x * s.y);
  }
  function inside(p, r) {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++)
      if ((r[i][0] > p[0]) !== (r[j][0] > p[0]) && p[1] < (r[j][1] - r[i][1]) * (p[0] - r[i][0]) / (r[j][0] - r[i][0]) + r[i][1]) c = !c;
    return c;
  }
  const near = (a, b) => vec({ lat: a[0], lon: a[1] }, { lat: b[0], lon: b[1] }).d;

  function parseCoord(text, datum, zone) {
    const s = text.trim(); if (!s) return null;
    const ok = (lat, lon) => lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180 ? { lat, lon } : null;
    const grid = (n, e) => { if (!(n > 4e5 && n < 2.5e6 && e > 1e5 && e < 9e5)) return null; const p = fromPTM(n, e, datum, zone); return { ...p, ptm: true }; };
    const dms = [...s.matchAll(/(\d{1,3})\s*°\s*(\d{1,2})\s*['’′]\s*(\d{1,2}(?:\.\d+)?)?\s*(?:["”″]|'')?\s*([NSEW])/gi)];
    if (dms.length === 2) {
      let la, lo;
      for (const m of dms) { if (+m[2] >= 60 || +(m[3] || 0) >= 60) return null; const v = +m[1] + m[2] / 60 + (m[3] || 0) / 3600, h = m[4].toUpperCase(); if (h === 'N' || h === 'S') la = h === 'S' ? -v : v; else lo = h === 'W' ? -v : v; }
      return la === undefined || lo === undefined ? null : ok(la, lo);
    }
    const num = '([\\d,]+(?:\\.\\d+)?)';
    const N = s.match(new RegExp('\\bN(?:orthing)?\\s*[:=]?\\s*' + num, 'i')), E = s.match(new RegExp('\\bE(?:asting)?\\s*[:=]?\\s*' + num, 'i'));
    if (N && E) return grid(+N[1].replace(/,/g, ''), +E[1].replace(/,/g, ''));
    if (!/^[-+\d.,\s]+$/.test(s)) return null;
    let t = s.split(/\s*,\s+|\s+|\s*;\s*/).filter(Boolean);
    if (t.length === 1) t = s.split(',');
    if (t.length !== 2) return null;
    const [a, b] = t.map(x => +x.replace(/,/g, '')); if (!isFinite(a) || !isFinite(b)) return null;
    if (Math.abs(a) <= 180 && Math.abs(b) <= 180) return Math.abs(a) > 90 ? ok(b, a) : ok(a, b);
    return grid(a, b);
  }

  function parseKML(text) {
    const doc = new DOMParser().parseFromString(text, 'text/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('Sira ang KML sa loob ng file.');
    const kids = (el, n) => [...el.getElementsByTagNameNS('*', n)], one = (el, n) => { for (const c of el.children) if (c.localName === n) return c.textContent.trim(); return ''; };
    const co = el => { const c = kids(el, 'coordinates')[0]; if (!c) return []; return c.textContent.trim().split(/\s+/).map(x => x.split(',').map(Number)).filter(x => isFinite(x[0]) && isFinite(x[1]) && Math.abs(x[1]) <= 90 && Math.abs(x[0]) <= 180).map(x => [x[1], x[0]]); };
    const lots = [], areas = [], corners = [], points = [], polys = [], lines = [];
    const F = { OWNER: 'owner', TAX_DEC_NO: 'tax', TITLE_NO: 'title', BARANGAY: 'brgy', SURVEY_PLAN: 'plan', REMARKS: 'notes' };
    const extra = pm => { const o = {}; for (const d of [...kids(pm, 'Data'), ...kids(pm, 'SimpleData')]) { const n = (d.getAttribute('name') || '').trim().toUpperCase().replace(/\s+/g, '_'), v = (d.localName === 'Data' ? one(d, 'value') : d.textContent.trim()).slice(0, 300); if (!v) continue; if (n === 'LOT_NO') o.lot = v; else if (n === 'AREA') { const a = parseFloat(v.replace(/,/g, '')); if (a > 0) o.area = a; } else if (F[n]) (o.i || (o.i = {}))[F[n]] = v; } return o; };
    const seenL = new Set(), seenP = new Set(); let raw = 0, last = null;
    const key = a => a.map(p => p[0].toFixed(6) + ',' + p[1].toFixed(6));
    for (const pm of kids(doc, 'Placemark')) {
      const ex = kids(pm, 'ExtendedData').length ? extra(pm) : {}, name = (one(pm, 'name') || ex.lot || '').slice(0, 120), desc = one(pm, 'description');
      for (const el of kids(pm, 'Point')) {
        const c = co(el)[0]; if (!c) continue; raw++;
        const id = name + key([c]); if (seenP.has(id)) continue; seenP.add(id);
        const ar = name.match(/^A\s*=\s*([\d,.]+)\s*sq/i);
        if (ar) { const v = +ar[1].replace(/,/g, ''); areas.push({ v, c }); if (last && last.own === undefined && near(last.c, c) < 15) last.own = v; last = null; }
        else if (desc === '$LOTPREP' || /^lot\s*[\w-]+/i.test(name)) lots.push(last = { name: name.replace(/^lot\s*(?=\d)/i, 'Lot '), c });
        else if (desc === 'LOTCORNER') corners.push({ name, c });
        else points.push({ name: name || 'Walang pangalan', c });
      }
      for (const el of kids(pm, 'LineString')) {
        const c = co(el); if (c.length < 2) continue; raw++;
        if (desc === 'MONS') continue;
        const k = key(c), id = k.join() < [...k].reverse().join() ? k.join() : [...k].reverse().join();
        if (seenL.has(id)) continue; seenL.add(id); lines.push(c);
      }
      for (const el of kids(pm, 'Polygon')) {
        const outer = kids(el, 'outerBoundaryIs')[0], c = outer ? co(outer) : []; raw++;
        if (c.length < 3) continue;
        const r = near(c[0], c[c.length - 1]) < 0.005 ? c.slice(0, -1) : c, a = area(r); if (a < 0.5) continue;
        const twin = polys.findIndex(p => (p.name === name || !p.name || !name) && Math.abs(p.a - a) < Math.max(0.5, a * 0.001) && inside([r.reduce((s, x) => s + x[0], 0) / r.length, r.reduce((s, x) => s + x[1], 0) / r.length], p.r));
        if (twin >= 0) { if (r.length < polys[twin].r.length) polys[twin].r = r; if (!polys[twin].name) polys[twin].name = name; if (ex.i && !polys[twin].i) { polys[twin].i = ex.i; polys[twin].rec = ex.area; } continue; }
        const p = { r, a, name, bb: [Math.min(...r.map(x => x[0])), Math.min(...r.map(x => x[1])), Math.max(...r.map(x => x[0])), Math.max(...r.map(x => x[1]))] }; if (ex.i) p.i = ex.i; if (ex.area) p.rec = ex.area; if (ex.lot) p.lot = 1; polys.push(p);
      }
    }
    const merged = [];
    for (const l of lots) if (!merged.some(m => m.name === l.name && near(m.c, l.c) < 15)) merged.push(l);
    for (const l of merged) {
      let b = -1; polys.forEach((p, i) => { if (l.c[0] >= p.bb[0] && l.c[0] <= p.bb[2] && l.c[1] >= p.bb[1] && l.c[1] <= p.bb[3] && inside(l.c, p.r) && (b < 0 || p.a < polys[b].a)) b = i; });
      l.poly = b;
      let q = null, qd = 6; for (const x of areas) { if (b >= 0 && !inside(x.c, polys[b].r)) continue; const d = near(x.c, l.c); if (d < qd) { qd = d; q = x.v; } }
      l.label = l.own ?? q; delete l.own;
    }
    const own = new Map(); for (const l of merged) if (l.poly >= 0) own.set(l.poly, (own.get(l.poly) || []).concat(l));
    polys.forEach((p, i) => { const nm = p.lot || /^\d+[\w-]*$/.test(p.name) ? 'Lot ' + p.name.replace(/^lot\s*/i, '') : p.name; if (p.name && !(own.get(i) || []).some(l => !p.lot || l.name === nm)) { const l = { name: nm, c: inside(center(p.r), p.r) ? center(p.r) : p.r[0], poly: i, label: null }; merged.push(l); own.set(i, (own.get(i) || []).concat(l)); } });
    for (const l of merged) { const p = polys[l.poly]; l.also = p ? own.get(l.poly).filter(o => o !== l && o.name !== l.name).map(o => o.name) : []; if (p && p.i && !(p.lot && l.name !== 'Lot ' + p.name.replace(/^lot\s*/i, ''))) l.i = p.i; if (p && p.rec && l.label == null) l.label = p.rec; }
    for (const p of polys) { delete p.bb; delete p.i; delete p.rec; delete p.lot; }
    const dn = kids(doc, 'Document')[0];
    const overlays = kids(doc, 'GroundOverlay').map(g => {
      const v = n => { const e = kids(g, n)[0]; return e ? parseFloat(e.textContent) : NaN; }, h = kids(g, 'href')[0];
      return { name: one(g, 'name'), href: h ? h.textContent.trim() : '', b: [[v('south'), v('west')], [v('north'), v('east')]], rot: v('rotation') || 0 };
    }).filter(o => o.href && o.b.flat().every(isFinite));
    return { lots: merged, corners, points, polys, lines, overlays, title: dn ? one(dn, 'name').slice(0, 80) : '', net: kids(doc, 'NetworkLink').length, raw };
  }
  function center(r) {
    let x = 0, y = 0, a = 0; const o = r[0];
    for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], f = (p[1] - o[1]) * (q[0] - o[0]) - (q[1] - o[1]) * (p[0] - o[0]); a += f; x += (p[1] + q[1] - 2 * o[1]) * f; y += (p[0] + q[0] - 2 * o[0]) * f; }
    return a ? [o[0] + y / (3 * a), o[1] + x / (3 * a)] : o;
  }
  function vertices(layer, poly) {
    const r = layer.polys[poly].r, used = new Set();
    return r.map((c, i) => {
      let b = null, bd = 1.6; layer.corners.forEach((k, j) => { const d = near(k.c, c); if (d < bd && !used.has(j) && inside(k.c, r)) { bd = d; b = j; } });
      if (b !== null) used.add(b);
      return { c, name: b !== null ? 'Corner ' + layer.corners[b].name : 'Kanto ' + String.fromCharCode(65 + i % 26) + (i > 25 ? Math.floor(i / 26) : '') };
    });
  }
  root.Core = { toPTM, fromPTM, vec, quad, dist, area, inside, near, parseCoord, parseKML, vertices, center };
})(globalThis);
