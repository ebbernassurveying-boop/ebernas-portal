'use strict';
{
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const VERSION = '0.6.2', $ = i => document.getElementById(i), C = Core;
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('mapa.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('mapa.' + k, JSON.stringify(v)); } catch {} } };
let datum = store.get('datum', 'LUZ'), zone = store.get('zone', 3), base = store.get('base', 'sat');
let loaded = false, munF = store.get('mun', ''), layers = [], me = null, target = null, nav = false, watch = null, head = null, headAt = 0, follow = false, picking = false, wake = null;

let tt; function toast(s, ms = 5000) { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), ms); }

/* ---- Imbakan ---- */
const mem = new Map();
const db = new Promise(r => { try { const q = indexedDB.open('mapa', 2); q.onupgradeneeded = () => { for (const n of ['layers', 'roads']) if (!q.result.objectStoreNames.contains(n)) q.result.createObjectStore(n, { keyPath: 'id' }); }; q.onblocked = () => r(null); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch { r(null); } });
async function tx(mode, f, st = 'layers') { const d = await db; if (!d) throw new Error('walang imbakan'); return new Promise((ok, no) => { const t = d.transaction(st, mode), q = f(t.objectStore(st)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); }

/* ---- Mapa ---- */
const view = store.get('view', null);
const map = L.map('map', { zoomControl: false, preferCanvas: true, zoomSnap: .5, maxZoom: 22, renderer: L.canvas({ tolerance: 8 }) }).setView(view ? view.c : [12.5, 122], view ? view.z : 6);
map.attributionControl.setPrefix('Leaflet'); L.control.scale({ imperial: false }).addTo(map);
const TILES = {
  sat: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 22, maxNativeZoom: 18, attribution: 'Tiles © Esri, Maxar, Earthstar Geographics' }),
  osm: L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 22, maxNativeZoom: 19, attribution: '© OpenStreetMap contributors' })
};
let tileOK = false;
for (const t of Object.values(TILES)) { t.on('tileload', () => { if (!tileOK) { tileOK = true; netState(); restyle(); } }); t.on('tileerror', () => { if (!navigator.onLine && tileOK) { tileOK = false; netState(); restyle(); } }); }
function setBase(b) { base = b; store.set('base', b); tileOK = false; for (const t of Object.values(TILES)) t.remove(); if (TILES[b]) TILES[b].addTo(map); for (const x of $('base').children) { x.classList.toggle('on', x.dataset.b === b); x.setAttribute('aria-pressed', x.dataset.b === b); } netState(); restyle(); }
const lineColor = () => base === 'sat' && tileOK ? '#FFE14D' : '#185FA5';
function restyle() { if (loaded) { gridL.redraw(); relabel(); } for (const l of layers) if (l.g) l.g.eachLayer(x => x.setStyle && x.setStyle({ color: lineColor() })); }
function netState() { $('net').textContent = navigator.onLine ? 'Online' : 'Offline'; }
addEventListener('online', () => { netState(); if (TILES[base]) TILES[base].redraw(); }); addEventListener('offline', () => { tileOK = false; netState(); restyle(); });

const vis = l => l.on && (!munF || munOf(l) === munF);
const labels = L.layerGroup().addTo(map), sel = L.layerGroup().addTo(map), route = L.layerGroup().addTo(map);
function draw(l) {
  if (l.g) l.g.remove(); if (l.im) l.im.remove(); (l.urls || []).forEach(URL.revokeObjectURL); l.urls = [];
  l.g = L.layerGroup(); l.im = L.layerGroup(); l.lazy = !vis(l); if (l.lazy) return; // iguguhit lang kapag kailangan
  for (const o of l.overlays) if (o.blob) { const u = URL.createObjectURL(o.blob); l.urls.push(u); L.imageOverlay(u, o.b).addTo(l.im); }
  const st = { color: lineColor(), weight: 2 };
  for (const p of l.lines) L.polyline(p, { ...st, interactive: false }).addTo(l.g);
  l.polys.forEach((p, i) => L.polygon(p.r, { ...st, fillOpacity: 0, bubblingMouseEvents: true }).on('click', e => { if (picking) return; const k = l.lots.find(x => x.poly === i); if (k) { L.DomEvent.stop(e); lotTarget(l, k); } }).addTo(l.g));
  for (const p of l.points) L.circleMarker(p.c, { radius: 5, color: '#A32D2D', weight: 2, fillOpacity: .6 }).on('click', e => { if (picking) return; L.DomEvent.stop(e); setTarget({ name: p.name, sub: munOf(l) + ' · ' + title(l), lat: p.c[0], lon: p.c[1] }); }).addTo(l.g);
  if (vis(l)) { l.im.addTo(map); l.g.addTo(map); }
}
function relabel() {
  labels.clearLayers(); const z = map.getZoom(), b = map.getBounds().pad(.05); let n = 0;
  roadNames(b, z); if (z < 17) return;
  const put = (t, c, k) => { if (n++ < 300) L.marker(c, { interactive: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: el('div', { className: 'lb ' + k, textContent: t, style: 'transform:translate(-50%,-50%);width:max-content' }) }) }).addTo(labels); };
  for (const l of layers) if (vis(l)) {
    if (z >= 18) for (const k of l.lots) if (b.contains(k.c) && !(target && target.lot === k)) put(k.name.replace(/^Lot /, ''), k.c, '');
    for (const p of l.points) if (b.contains(p.c)) put(p.name, p.c, '');
    if (z >= 20) for (const k of l.corners) if (b.contains(k.c)) put(k.name, k.c, 'cn');
  }
}
map.on('moveend', () => { relabel(); const c = map.getCenter(); store.set('view', { c: [c.lat, c.lng], z: map.getZoom() }); });
map.on('dragstart', () => { follow = false; $('bg').classList.remove('on'); });
map.on('click', e => { if (picking) { picking = false; $('x').hidden = true; stopGPS(); me = { lat: e.latlng.lat, lon: e.latlng.lng, acc: 0, man: true }; meDraw(); toast('Manwal na lokasyon ito, hindi GPS.'); return; } $('res').hidden = true; $('munl').hidden = true; });

/* ---- Import ---- */
async function readFile(f) {
  if (f.size > 80e6) throw new Error('Masyadong malaki (lampas 80 MB).');
  const u = new Uint8Array(await f.arrayBuffer()); let text, files = {};
  if (u[0] === 0x50 && u[1] === 0x4b) {
    let sum = 0; try { files = fflate.unzipSync(u, { filter: x => (sum += x.originalSize) <= 300e6 }); } catch { throw new Error('Sira o putol ang KMZ. I-download ulit ang file.'); } if (sum > 300e6) throw new Error('Masyadong malaki ang laman ng KMZ.');
    const k = files['doc.kml'] ? 'doc.kml' : Object.keys(files).find(n => /\.kml$/i.test(n)); if (!k) throw new Error('Walang KML sa loob ng KMZ.'); text = new TextDecoder().decode(files[k]);
  } else text = new TextDecoder().decode(u);
  if (!/<kml[\s>]/i.test(text.slice(0, 5000))) throw new Error('Hindi ito KMZ o KML.');
  const d = C.parseKML(text), warn = [];
  for (const o of d.overlays) { const b = files[decodeURIComponent(o.href.replace(/^\.\//, ''))]; if (b) o.blob = new Blob([b], { type: /png$/i.test(o.href) ? 'image/png' : 'image/jpeg' }); else warn.push('may larawang wala sa loob ng file'); if (o.rot) warn.push('may larawang nakaikot na maaaring wala sa puwesto'); }
  if (d.net) warn.push('may link sa internet na hindi gagana offline');
  if (!(d.lots.length + d.points.length + d.polys.length + d.lines.length + d.overlays.length + d.corners.length)) throw new Error(d.net ? 'Link lang sa internet ang laman, walang lote.' : 'Walang lote, linya o punto sa file.');
  return { d, warn: [...new Set(warn)] };
}
async function addFiles(fs) {
  for (const f of fs) {
    try {
      toast('Binabasa ang ' + f.name + '…', 60000); await new Promise(r => setTimeout(r, 30));
      const { d, warn } = await readFile(f); $('toast').classList.remove('on'); const w = await where({ file: f.name, title: f.name.replace(/\.(kmz|kml)$/i, ''), mun: guess(d.title) || (munF === NM ? '' : munF) || lastMun(), n: d.lots.length }); if (!w) { toast('Hindi na-import ang ' + f.name + '.'); continue; }
      const old = layers.find(l => title(l).toLowerCase() === w.title.toLowerCase() && (l.mun || '') === w.mun);
      if (old && !await ask(`May "${w.title}" na sa ${w.mun}. Palitan ng bago?`, 'Palitan')) { toast('Hindi pinalitan.'); continue; }
      const l = { id: old ? old.id : Date.now() + '-' + Math.random().toString(36).slice(2, 7), ...d, name: f.name, title: w.title, mun: w.mun, on: true, warn }; const kept = await save(l);
      if (old) { old.g.remove(); old.im.remove(); layers[layers.indexOf(old)] = l; if (target && target.lid === old.id) setTarget(null); } else layers.push(l);
      setMun(w.mun, true); draw(l); zoomTo(l); list(); relabel(); $('panel').hidden = true;
      toast(kept ? `Na-save sa ${l.mun}: ${l.lots.length} lote, ${l.lines.length + l.polys.length} hugis.` + (warn.length ? ' Paalala: ' + warn.join('; ') + '.' : '') : 'Nabasa pero HINDI na-save. Mawawala ito pag isinara ang app.', 8000);
    } catch (e) { toast(f.name + ': ' + (e.message || 'Hindi mabasa ang file.'), 8000); }
  }
}
async function save(l) { const { g, im, urls, lazy, ...d } = l; try { await tx('readwrite', s => s.put(d)); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); return true; } catch { return false; } }
let opening = false;
async function opened() { /* file na binuksan mula sa Messenger, Drive, atbp. */
  if (!Cap || opening || !$('up').hidden) return; opening = true;
  try { const r = await Cap.nativePromise('Buksan', 'take', {}); if (r && r.error) toast(r.error, 8000); else if (r && r.data) { const b = atob(r.data), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); await addFiles([new File([u], r.name || 'mapa.kmz')]); } } catch {} opening = false;
}
function zoomTo(...ls) { const p = ls.flatMap(l => [...l.lots.map(x => x.c), ...l.points.map(x => x.c), ...l.corners.map(x => x.c), ...l.lines.flat(), ...l.polys.flatMap(x => x.r), ...l.overlays.flatMap(o => o.b)]); follow = false; $('bg').classList.remove('on'); if (p.length) map.fitBounds(L.latLngBounds(p).pad(.05), { maxZoom: 19 }); }
const title = l => l.title || l.name.replace(/\.(kmz|kml)$/i, ''), NM = 'Walang munisipyo', munOf = l => l.mun || NM;
const lastMun = () => { const l = [...layers].reverse().find(x => x.mun); return l ? l.mun : ''; };
const muns = () => { const m = new Map(); for (const l of layers) m.set(munOf(l), (m.get(munOf(l)) || 0) + 1); return [...m].sort((a, b) => (a[0] === NM) - (b[0] === NM) || a[0].localeCompare(b[0])); };
const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const PL = (window.PLACES || []).map(x => { const [n, p, o] = x.split('|'), t = n + (p ? ', ' + p : ''); return { t, k: plain(t), s: plain(t + ' ' + (o || '')) }; });
const guess = t => { const q = plain(t || ''); if (!q) return ''; const m = PL.filter(x => plain(x.t.split(',')[0]) === q || x.k === q); return m.length === 1 ? m[0].t : ''; };
let whR, whSel = '';
function where(o) {
  $('uf').textContent = o.file + (o.n ? ` · ${o.n} lote` : ''); $('un').value = o.title; $('um').value = o.mun; whSel = o.mun; $('ue').textContent = ''; $('up').hidden = false; places(); if (!o.mun) $('um').focus();
  return new Promise(r => whR = r);
}
function places() {
  const v = $('um').value.trim(), q = plain(v), used = muns().map(x => x[0]).filter(x => x !== NM), out = [], add = (t, note) => out.push(el('button', { type: 'button', className: whSel === t ? 'on' : '', onclick() { whSel = t; $('um').value = t; $('ue').textContent = ''; $('um').blur(); places(); } }, el('span', { textContent: t }), el('small', { className: 's', textContent: note || '' })));
  if (whSel && v === whSel) add(whSel, 'Napili');
  else if (!q) used.forEach(t => add(t, 'Nagamit na'));
  else { const w = q.split(' '); used.filter(t => w.every(x => plain(t).includes(x))).forEach(t => add(t, 'Nagamit na')); PL.filter(x => !used.includes(x.t) && w.every(k => (' ' + x.s).includes(' ' + k))).sort((a, b) => b.k.startsWith(q) - a.k.startsWith(q)).slice(0, 40).forEach(x => add(x.t)); }
  $('ul').replaceChildren(...(out.length ? out : [el('p', { className: 's', textContent: q ? 'Walang ganyan sa listahan. Tingnan ang spelling.' : 'I-type ang pangalan ng munisipyo o lungsod.' })]));
}
$('um').oninput = () => { if ($('um').value !== whSel) whSel = ''; $('ue').textContent = ''; places(); };
$('uc').onclick = () => { $('up').hidden = true; whR(null); };
$('us').onclick = () => { if (!whSel) { const c = $('ul').querySelectorAll('button'); if (c.length === 1) c[0].click(); } if (!whSel) { $('ue').textContent = 'Pumili muna ng munisipyo o lungsod sa listahan.'; return; } $('up').hidden = true; whR({ title: $('un').value.trim() || 'Walang pangalan', mun: whSel }); };
function setMun(m, quiet) {
  munF = m && muns().some(x => x[0] === m) ? m : ''; store.set('mun', munF); $('munl').hidden = true; munBar(); showOnly(); if ($('q').value) find();
  if (!quiet && munF) { const ls = layers.filter(l => munOf(l) === munF); for (const l of ls) if (!l.on) { l.on = true; draw(l); save(l); } zoomTo(...ls); list(); relabel(); }
}
function showOnly() { for (const l of layers) if (l.g) { if (vis(l)) { if (l.lazy) draw(l); else { l.im.addTo(map); l.g.addTo(map); } } else { l.g.remove(); l.im.remove(); } } if (target && target.l && !vis(target.l)) setTarget(null); relabel(); if (loaded) list(); }
function munBar() { const m = muns(); if (loaded && munF && !m.some(x => x[0] === munF)) { munF = ''; store.set('mun', ''); showOnly(); return; } $('mun').hidden = !m.length || nav; $('mun').textContent = munF || 'Lahat ng lugar'; $('mun').classList.toggle('on', !!munF); }
$('mun').onclick = () => { $('res').hidden = true; if (!$('munl').hidden) { $('munl').hidden = true; return; } const row = (t, n, v) => el('button', { type: 'button', className: munF === v ? 'on' : '', onclick: () => setMun(v) }, el('span', { textContent: t }), el('small', { className: 's', textContent: n + ' file' })); $('munl').replaceChildren(row('Lahat ng lugar', layers.length, ''), ...muns().map(([t, n]) => row(t, n, t))); $('munl').hidden = false; };
let askR; function ask(t, y) { $('at').textContent = t; $('ay').textContent = y; $('ask').hidden = false; $('an').focus(); return new Promise(r => askR = r); }
$('an').onclick = () => { $('ask').hidden = true; askR(false); }; $('ay').onclick = () => { $('ask').hidden = true; askR(true); };
function list() {
  munBar(); portalBox();
  $('layers').replaceChildren(...muns().flatMap(([m]) => [el('h3', { className: 'mh', textContent: m }), roadBox(m), ...layers.filter(l => munOf(l) === m).map(l => el('div', { className: 'ly' }, el('b', { textContent: title(l) }), el('br'), el('small', { className: 's', textContent: `${l.lots.length} lote · ${l.points.length + l.corners.length} punto · naka-save sa phone` }),
    el('div', {}, el('button', { textContent: 'Tingnan', onclick() { l.on = true; save(l); if (munF && munOf(l) !== munF) setMun(munOf(l), true); draw(l); zoomTo(l); list(); relabel(); $('panel').hidden = true; } }), el('button', { textContent: l.on ? 'Itago' : 'Ipakita', onclick() { l.on = !l.on; draw(l); save(l); list(); relabel(); } }),
      el('button', { textContent: 'I-edit', async onclick() { const w = await where({ file: l.name, title: title(l), mun: l.mun || '', n: l.lots.length }); if (!w) return; const was = munF && munOf(l) === munF; l.title = w.title; l.mun = w.mun; const k = await save(l); if (was) setMun(w.mun, true); else showOnly(); list(); if (target && target.lid === l.id) setTarget(null); toast(k ? 'Na-save.' : 'HINDI na-save ang pagbabago.'); } }),
      el('button', { textContent: 'Alisin', async onclick() { if (!await ask(`Alisin ang "${title(l)}" sa app? Hindi magagalaw ang original mong file.`, 'Alisin')) return; try { await tx('readwrite', s => s.delete(l.id)); } catch {} l.g.remove(); l.im.remove(); layers = layers.filter(x => x !== l); if (target && target.lid === l.id) setTarget(null); list(); relabel(); } }))))]));
  if (!layers.length) $('layers').append(el('p', { className: 's', textContent: 'Wala pang file. I-import ang KMZ para makita ang mga lote.' }));
}

/* ---- Search ---- */
const norm = s => s.toLowerCase().replace(/\blot\s*/g, '').replace(/[^a-z0-9ñ]+/g, ' ').trim();
const from = () => me || (() => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng }; })();
function row(name, sub, o, f) { return el('button', { type: 'button', onclick: f }, el('span', {}, el('b', { textContent: name }), el('small', { textContent: sub })), el('small', { textContent: me && o ? C.dist(C.vec(me, o).d) : '' })); }
function find() {
  const s = $('q').value.trim(), out = []; $('clr').hidden = !s; if (!s) { $('res').hidden = true; return out; }
  const p = C.parseCoord(s, datum, zone);
  if (p) out.push(row(`${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`, p.ptm ? `Mula sa PTM Zone ${'I II III IV V'.split(' ')[zone - 1]}, ${datum === 'LUZ' ? 'Luzon 1911' : 'PRS92'}` : 'Lat, Long (WGS84)', p, () => pick({ name: 'Coordinates', sub: s, ...p })));
  else {
    const words = plain(s).split(' '), scope = layers.filter(l => !munF || munOf(l) === munF); let hit = [];
    const look = (n, ls) => { if (n) for (const l of ls) { for (const k of l.lots) { const m = norm(k.name); if (m.includes(n)) hit.push([m === n ? 0 : m.startsWith(n) ? 1 : 2, m, l, k, 1]); else if (k.i && words.join('').length >= 3) { const o = plain(Object.values(k.i).join(' ')); if (words.every(w => o.includes(w))) hit.push([plain(k.i.owner || '').startsWith(words.join(' ')) ? 3 : 4, m, l, k, 1]); } } for (const k of l.points) { const m = norm(k.name); if (m.includes(n)) hit.push([m === n ? 0 : m.startsWith(n) ? 1 : 2, m, l, k, 0]); } } };
    look(norm(s), scope);
    if (!hit.length && words.length > 1) for (let i = words.length - 1; i > 0 && !hit.length; i--) for (const [a, b] of [[words.slice(0, i), words.slice(i)], [words.slice(-i), words.slice(0, -i)]]) if (!hit.length) { const ls = layers.filter(l => b.every(w => plain(munOf(l) + ' ' + title(l)).includes(w))); if (ls.length && ls.length <= layers.length) look(norm(a.join(' ')), ls); }
    hit.sort((a, b) => a[0] - b[0] || a[1].localeCompare(b[1], 'en', { numeric: true }));
    for (const [, , l, k, lot] of hit.slice(0, 30)) out.push(row(k.name, (k.i && k.i.owner ? k.i.owner + ' · ' : '') + (lot && k.label ? k.label.toLocaleString('en-US') + ' sq.m. · ' : '') + munOf(l) + ' · ' + title(l), { lat: k.c[0], lon: k.c[1] }, () => { if (!l.on) { l.on = true; draw(l); list(); save(l); } lot ? lotTarget(l, k, true) : pick({ name: k.name, sub: munOf(l) + ' · ' + title(l), lat: k.c[0], lon: k.c[1] }); }));
    if (/[a-zñ]{3}/i.test(s)) out.push(row(`Hanapin ang "${s}" sa internet`, navigator.onLine ? 'Lugar, barangay o kalye' : 'Kailangan ng signal', null, () => online(s)));
  }
  $('res').replaceChildren(...(out.length ? out : [el('p', { textContent: munF ? `Walang nahanap sa ${munF}. Piliin ang "Lahat ng lugar" para hanapin sa iba.` : layers.length ? 'Walang nahanap. Subukan ang lot number, may-ari, pangalan ng lugar, o N at E.' : 'Wala pang file. I-import muna ang KMZ mo.' })])); $('res').hidden = false; $('munl').hidden = true; return out;
}
let lastNet = 0;
async function online(s) {
  if (window.MAPA_SAMPLE) return toast('Wala sa preview ang paghahanap sa internet. Lote at coordinates muna.');
  if (!navigator.onLine) return toast('Walang internet. Mga lote at coordinates lang ang mahahanap ngayon.');
  if (Date.now() - lastNet < 1100) return; lastNet = Date.now();
  $('res').replaceChildren(el('p', { textContent: 'Hinahanap…' }));
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&countrycodes=ph&q=' + encodeURIComponent(munF && munF !== NM ? s + ', ' + munF : s), { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw 0; const j = await r.json();
    $('res').replaceChildren(...(j.length ? j.map(x => { const o = { lat: +x.lat, lon: +x.lon }, nm = String(x.display_name); return row(nm.split(',')[0], nm.split(',').slice(1, 5).join(',').trim(), o, () => pick({ name: nm.split(',')[0], sub: nm, ...o })); }) : [el('p', { textContent: 'Walang nahanap na lugar.' })]), el('p', { className: 's', textContent: 'Data © OpenStreetMap contributors' }));
  } catch { $('res').replaceChildren(el('p', { textContent: 'Hindi maabot ang online na paghahanap. Gumagana pa rin ang mga lote at coordinates.' })); }
}
$('q').oninput = find; $('q').onfocus = () => { if ($('q').value) find(); };
$('sf').onsubmit = e => { e.preventDefault(); $('q').blur(); const r = find(); if (r.length) r[0].click(); };
$('clr').onclick = () => { $('q').value = ''; find(); $('q').focus(); };
function pick(t) { $('res').hidden = true; $('q').blur(); follow = false; $('bg').classList.remove('on'); map.setView([t.lat, t.lon], Math.max(map.getZoom(), 18), { animate: false }); setTarget(t); }

/* ---- Target ---- */
function lotTarget(l, k, move) {
  if (munF && munOf(l) !== munF) setMun(munOf(l), true);
  const c = k.poly >= 0 && !k.also.length && C.inside(C.center(l.polys[k.poly].r), l.polys[k.poly].r) ? C.center(l.polys[k.poly].r) : k.c;
  const t = { name: k.name, sub: munOf(l) + ' · ' + title(l), lat: c[0], lon: c[1], lid: l.id, lot: k, l };
  move ? pick(t) : setTarget(t); $('res').hidden = true;
}
function setTarget(t) { target = t; if (!t) { stopNav(); sel.clearLayers(); $('card').hidden = true; relabel(); return; } card(); mark(); relabel(); step(); reveal(); }
function reveal() { if (nav || $('card').hidden) return; const p = map.latLngToContainerPoint([target.lat, target.lon]), top = 130, bot = $('card').offsetTop; if (p.y > top + 20 && p.y < bot - 30 && p.x > 20 && p.x < map.getSize().x - 70) return; map.panBy([p.x - map.getSize().x / 2, p.y - (top + bot) / 2], { animate: false }); }
function mark() {
  sel.clearLayers(); if (!target) return; const t = target;
  if (t.lot && t.lot.poly >= 0) L.polygon(t.l.polys[t.lot.poly].r, { color: '#D85A30', weight: 4, fillColor: '#EF9F27', fillOpacity: .3, interactive: false }).addTo(sel);
  L.circleMarker([t.lat, t.lon], { radius: 8, color: '#fff', weight: 3, fillColor: '#A32D2D', fillOpacity: 1, interactive: false }).addTo(sel);
}
function card() {
  const t = target, k = t.lot, g = C.toPTM(t.lat, t.lon, datum, zone), f = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), box = $('card'), a = k && k.poly >= 0 ? t.l.polys[k.poly].a : 0;
  box.replaceChildren(el('div', { className: 'h' }, el('div', {}, el('h2', { textContent: k && t.corner ? `${k.name}, ${t.corner}` : t.name }), el('small', { className: 's', textContent: t.sub })), el('button', { textContent: 'Isara', onclick: () => setTarget(null) })));
  if (k) box.append(el('p', { textContent: [k.label ? `Nakasulat: ${k.label.toLocaleString('en-US')} sq.m.` : '', a ? `Sukat sa mapa: ${a.toLocaleString('en-US', { maximumFractionDigits: 1 })} sq.m.` : 'Walang saradong hugis sa file; gitna ng numero ang tuturuan.'].filter(Boolean).join(' · ') }));
  if (k && k.i) { const d = el('dl', { className: 'inf' }); for (const [f, n] of [['owner', 'May-ari'], ['tax', 'Tax Dec'], ['title', 'Title'], ['brgy', 'Barangay'], ['plan', 'Plan'], ['notes', 'Notes']]) if (k.i[f]) d.append(el('dt', { textContent: n }), el('dd', { textContent: k.i[f] })); box.append(d); }
  if (k && k.also.length) box.append(el('p', { className: 'w', textContent: `Paki-check: nasa loteng ito rin ang ${k.also.join(', ')}.` }));
  if (k && a && k.label && Math.abs(a - k.label) > Math.max(2, k.label * .0005)) box.append(el('p', { className: 'w', textContent: 'Hindi tugma ang nakasulat na area at ang sukat sa mapa.' }));
  box.append(el('button', { className: 'go', textContent: 'Sundan ang kalsada', onclick: startRoad }), el('button', { className: 'dt', textContent: 'Diretsong turo', onclick: startNav }));
  if (k && k.poly >= 0) { const v = C.vertices(t.l, k.poly), mk = (n, c) => el('button', { textContent: n || 'Gitna', className: (t.corner || '') === n ? 'on' : '', onclick() { const o = n ? { lat: c[0], lon: c[1] } : null; if (!o) return lotTarget(t.l, k); setTarget({ ...t, ...o, corner: n }); } }); box.append(el('div', { className: 'co' }, mk('', null), ...v.map(x => mk(x.name, x.c)))); }
  const link = el('a', { href: `https://www.google.com/maps/dir/?api=1&destination=${t.lat.toFixed(7)},${t.lon.toFixed(7)}`, target: '_blank', rel: 'noopener', textContent: 'Daan sa kalsada (Google Maps)' });
  box.append(el('p', { className: 'mono', textContent: `PTM ${datum === 'LUZ' ? 'Luzon 1911' : 'PRS92'}, Zone ${'I II III IV V'.split(' ')[zone - 1]}:\nN ${f(g.n)}   E ${f(g.e)}` }), el('p', { className: 'mono', textContent: `WGS84: ${t.lat.toFixed(7)}, ${t.lon.toFixed(7)}` }), el('p', {}, link)); box.hidden = nav; }

/* ---- GPS at turo ---- */
let meM, meC, fails = 0;
function meDraw() {
  if (!me) return; const p = [me.lat, me.lon];
  if (meM) meM.remove(); if (meC) meC.remove();
  if (me.acc) meC = L.circle(p, { radius: me.acc, color: '#185FA5', weight: 1, fillOpacity: .12, interactive: false }).addTo(map);
  meM = L.marker(p, { interactive: false, icon: L.divIcon({ className: '', iconSize: [22, 22], html: `<div class="me${me.man ? ' m' : ''}"></div>` }) }).addTo(map);
  if (follow) { map.setView(p, Math.max(map.getZoom(), 17), { animate: false }); if (road) map.panBy([0, -map.getSize().y * .16], { animate: false }); } gpsText(); if (wantRoad && nav) { wantRoad = false; plan(); } step(); fitNav();
}
function gpsText(s) { const old = me && !me.man && Date.now() - me.at > 15000; $('gps').textContent = s || (!me ? 'Hindi pa naka-on ang GPS' : me.man ? 'Manwal na lokasyon' : old ? `Luma ang GPS: ${Math.round((Date.now() - me.at) / 1000)} seg` : `GPS ± ${me.acc < 10 ? me.acc.toFixed(1) : Math.round(me.acc)} m`); }
setInterval(() => { if (watch !== null && me) gpsText(); }, 5000);
function stopGPS() { if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; }
function startGPS() {
  if (window.MAPA_SAMPLE) { gpsText('Preview: walang GPS'); toast('Walang GPS sa preview na ito. Buksan ang "Mga file at mapa" at itakda ang lokasyon sa mapa.', 9000); return; }
  if (watch !== null) return;
  if (!navigator.geolocation) return gpsText('Walang GPS ang browser na ito');
  gpsText('Hinahanap ang GPS…');
  watch = navigator.geolocation.watchPosition(p => { const c = p.coords; me = { lat: c.latitude, lon: c.longitude, acc: c.accuracy, at: p.timestamp || Date.now() }; if (c.speed > 1 && c.heading != null && !isNaN(c.heading) && Date.now() - headAt > 3000) head = c.heading; meDraw(); },
    e => { if (e.code === 1) { stopGPS(); gpsText('Bawal ang lokasyon'); toast('Hindi pinayagan ang lokasyon. ' + (IOS ? 'Sa iPhone: Settings > Privacy & Security > Location Services > Safari Websites.' : 'Payagan ito sa Settings ng phone.') + ' O itakda sa mapa mula sa "Mga file at mapa".', 9000); } else gpsText(me ? undefined : 'Mahina ang GPS, lumabas sa bukas na lugar'); }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 30000 });
}
async function compass() {
  const D = window.DeviceOrientationEvent; if (!D) return; try { if (D.requestPermission) D.requestPermission().catch(() => {}); } catch {}
  const f = e => { let h = e.webkitCompassHeading; if (h == null) { if (!e.absolute || e.alpha == null) return; h = 360 - e.alpha; } head = (h + ((screen.orientation && screen.orientation.angle) || 0) + 360) % 360; headAt = Date.now(); turn(); };
  if (!compass.on) { compass.on = 1; addEventListener('deviceorientationabsolute', f); addEventListener('deviceorientation', f); }
}
$('bg').onclick = () => { follow = true; $('bg').classList.add('on'); startGPS(); compass(); if (me) meDraw(); };
function startNav() { if (!target) return; road = null; $('mute').hidden = true; nav = true; $('nav').hidden = false; $('card').hidden = true; $('sf').hidden = true; $('res').hidden = true; $('munl').hidden = true; $('mun').hidden = true; if (!me || !me.man) startGPS(); compass(); lock(); step(); fitted = false; fitNav(); }
let fitted = true; function fitNav() { if (fitted || !nav || !me) return; fitted = true; map.fitBounds(L.latLngBounds([[me.lat, me.lon], [target.lat, target.lon]]), { maxZoom: 20, paddingTopLeft: [50, 170], paddingBottomRight: [80, 90] }); }
function stopNav() { nav = false; road = null; asking = false; $('mute').hidden = true; $('nav').hidden = true; $('sf').hidden = false; munBar(); route.clearLayers(); if (wake) { wake.release().catch(() => {}); wake = null; } }
$('nx').onclick = () => { stopNav(); if (target) card(); };
async function lock() { try { wake = await navigator.wakeLock.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && nav) lock(); });
let az = 0; function turn() { if (nav && !road) $('arrow').style.transform = `rotate(${az - (head || 0)}deg)`; }
function step() {
  route.clearLayers(); if (!nav || !target) return; const nm = target.corner ? `${target.name}, ${target.corner}` : target.name;
  if (me && asking) return;
  if (road && me) return roadStep();
  if (!me) { $('nd').textContent = 'Hinihintay ang GPS'; $('nb').textContent = 'Lumabas sa bukas na lugar'; $('nt').textContent = 'papunta sa ' + nm; return; }
  const v = C.vec(me, target); az = v.az; const close = !me.man && v.d <= Math.max(me.acc, 3);
  $('nd').textContent = close ? 'Nasa paligid mo na' : C.dist(v.d); $('nb').textContent = close ? `Hanggang ± ${Math.round(me.acc)} m lang ang GPS. Hanapin na sa lupa.` : C.quad(v.az) + (head == null ? ' · hilaga ang taas ng arrow' : ''); $('nt').textContent = 'papunta sa ' + nm; turn();
  L.polyline([[me.lat, me.lon], [target.lat, target.lon]], { color: '#A32D2D', weight: 3, dashArray: '8 7', interactive: false }).addTo(route);
}

/* ---- Kalsada ---- */
let roads = [], road = null, asking = false, wantRoad = false, lastAsk = 0, off = 0, busy = false;
const Cap = window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform() ? Capacitor : null;
let voice = store.get('voice', true), en = false;
function say(f, e) { if (!voice) return; try { if (Cap) Cap.nativePromise('Boses', 'speak', { fil: f, en: e }).catch(() => {}); else if (window.speechSynthesis) { const v = ((speechSynthesis.getVoices && speechSynthesis.getVoices()) || []).find(x => /^(fil|tl)\b/i.test(x.lang)); speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(v ? f : e); if (v) u.voice = v; u.lang = v ? v.lang : 'en-US'; speechSynthesis.speak(u); } } catch {} }
function muteUI() { $('mute').classList.toggle('off', !voice); $('mute').setAttribute('aria-pressed', voice); $('mute').setAttribute('aria-label', voice ? 'Patayin ang boses' : 'Buksan ang boses'); }
$('mute').onclick = () => { voice = !voice; store.set('voice', voice); if (!voice && Cap) Cap.nativePromise('Boses', 'stop', {}).catch(() => {}); muteUI(); };
function startRoad() {
  if (!target) return; if (IOS && voice && window.speechSynthesis) try { speechSynthesis.speak(new SpeechSynthesisUtterance(' ')); } catch {} // iPhone: kailangang magsimula sa pindot ang boses
  startNav(); wantRoad = !me; if (me) plan(); else $('nd').textContent = 'Hinihintay ang GPS';
}
const same = (a, b) => a && b && Roads.D(a, b) < 5;
async function getRoute(a, b) {
  if (navigator.onLine && !window.MAPA_SAMPLE) try {
    const r = await fetch(`https://routing.openstreetmap.de/routed-car/route/v1/driving/${a[1].toFixed(6)},${a[0].toFixed(6)};${b[1].toFixed(6)},${b[0].toFixed(6)}?overview=false&steps=true&geometries=geojson`, { signal: AbortSignal.timeout(12000) });
    if (r.ok) { const x = Roads.osrm(await r.json()); if (x) { tx('readwrite', s => s.put({ id: '_last', to: b, r: x }), 'roads').catch(() => {}); return x; } }
  } catch {}
  await new Promise(r => setTimeout(r, 20)); let best = null;
  for (const x of roads) { const r = Roads.find(x, a, b); if (r && (!best || r.dur < best.dur)) best = r; } if (best) return best;
  try { const l = await tx('readonly', s => s.get('_last'), 'roads'); if (l && same(l.to, b) && Roads.locate(l.r, a).d < 300) return { ...l.r, src: 'naka-save' }; } catch {}
  return null;
}
async function plan(re) {
  if (busy) return; busy = true; lastAsk = Date.now(); asking = !re; const t = target; if (!re) { $('nd').textContent = 'Hinahanap ang daan…'; $('nb').textContent = ''; $('nt').textContent = 'papunta sa ' + t.name; }
  let r = null; try { r = await getRoute([me.lat, me.lon], [t.lat, t.lon]); } catch {} busy = false; asking = false;
  if (!nav || target !== t) return;
  if (!r) { if (re) return; toast(navigator.onLine ? 'Walang nahanap na daan sa kalsada. Diretsong turo muna.' : 'Walang signal at wala pang naka-save na kalsada rito. I-download ito sa "Mga file at mapa" habang may internet. Diretsong turo muna.', 9000); step(); return; }
  road = { ...r, prog: 0, said: {} }; off = 0; $('mute').hidden = false; muteUI();
  if (!re) { const f = road.steps[0], w = f && f.at <= 350; if (w) road.said[f.at.toFixed(0) + 'a'] = 1; say(`Simula na. ${spk(r.len)} papunta sa ${t.name}.` + (w ? ` Pagkatapos ng ${spk(f.at)}, ${Roads.phrase(f)}.` : ''), `Starting. ${spk(r.len, 1)} to ${t.name}.` + (w ? ` In ${spk(f.at, 1)}, ${Roads.phrase(f, 1)}.` : '')); }
  step();
  if (!re && road) { follow = false; $('bg').classList.remove('on'); map.fitBounds(L.latLngBounds([...r.pts, [t.lat, t.lon]]), { paddingTopLeft: [40, 170], paddingBottomRight: [80, 80] }); setTimeout(() => { if (road && nav) { follow = true; $('bg').classList.add('on'); meDraw(); } }, 4000); }
}
const spk = (m, e) => m >= 950 ? (m / 1000).toFixed(m < 9500 ? 1 : 0) + (e ? ' kilometers' : ' kilometro') : Math.max(10, Math.round(m / 10) * 10) + (e ? ' meters' : ' metro');
const mins = s => { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' oras ' + (m % 60) + ' min'; };
function roadStep() {
  const p = [me.lat, me.lon], q = Roads.locate(road, p, road.prog), far = q.d > Math.max(45, (me.acc || 0) * 1.5); off = far ? off + 1 : 0; if (!far) road.prog = q.at;
  const left = road.len - road.prog, nx = road.steps.find(s => s.at > road.prog + 8), td = C.vec(me, target).d, tn = target.corner ? `${target.name}, ${target.corner}` : target.name;
  if (!far && left < 25) { road = null; $('mute').hidden = true; toast('Dulo na ng daan. Sundan ang arrow papunta sa ' + tn + '.', 7000); say(`Dulo na ng daan. Sundan ang arrow papunta sa ${tn}.`, `End of the road. Follow the arrow to ${tn}.`); step(); return; }
  if (off >= 3 && Date.now() - lastAsk > 12000) plan(true);
  const d = nx ? nx.at - road.prog : left; $('nd').textContent = far ? 'Lumihis ka' : d < 1000 ? Math.max(0, Math.round(d / 10) * 10) + ' m' : (d / 1000).toFixed(1) + ' km';
  $('nb').textContent = far ? `${Math.round(q.d)} m ang layo sa daan. Hinahanapan ng bago.` : nx ? Roads.phrase(nx) : 'Diretso hanggang dulo ng daan'; $('nt').textContent = `${left < 1000 ? Math.round(left) + ' m' : (left / 1000).toFixed(1) + ' km'} pa · mga ${mins(road.dur * left / road.len)} · ${tn}`;
  $('arrow').style.transform = `rotate(${nx ? Roads.angle(nx.m) : 0}deg)`;
  if (nx && !far) { const k = nx.at.toFixed(0), z = d <= 60 ? 'b' : d <= 350 ? 'a' : ''; if (z && !road.said[k + z]) { road.said[k + z] = 1; const f = Roads.phrase(nx), e = Roads.phrase(nx, 1); say(z === 'b' ? f + '.' : `Pagkatapos ng ${spk(d)}, ${f[0].toLowerCase() + f.slice(1)}.`, z === 'b' ? e + '.' : `In ${spk(d, 1)}, ${e[0].toLowerCase() + e.slice(1)}.`); } }
  const rest = far ? road.pts : [q.p, ...road.pts.slice(q.i)]; L.polyline(rest, { color: '#fff', weight: 10, interactive: false }).addTo(route); L.polyline(rest, { color: '#3b0090', weight: 6, interactive: false }).addTo(route);
  L.polyline([road.pts[road.pts.length - 1], [target.lat, target.lon]], { color: '#A32D2D', weight: 3, dashArray: '8 7', interactive: false }).addTo(route);
}
/* ---- Portal: pagbasa lang ---- */
let pmaps = null, pbusy = '', perr = '';
const pbase = n => plain(n).replace(/^(cad|cadastral|cadastre)( \d+( [a-z])?)? /, '').replace(/( \d+)+$/, '') || plain(n);
const pmun = n => { const q = pbase(n), m = PL.filter(x => plain(x.t.split(',')[0]) === q || plain(x.t.split(',')[0]) === q + ' city'); return ((m.length === 1 && m[0]) || m.find(x => / pangasinan$/.test(x.k)) || { t: n }).t; };
function portalBox() {
  const b = $('ptl'); if (window.MAPA_SAMPLE) { b.hidden = true; return; } b.replaceChildren(el('h3', { textContent: 'Mga mapa sa portal' }));
  if (!Portal.user) { b.append(el('p', { className: 's', textContent: perr || 'Kunin ang mga KMZ na in-upload sa office.' }), el('button', { className: 'blue', textContent: 'Mag-login sa portal', onclick() { $('lg').hidden = false; $('lx').textContent = ''; ($('le').value ? $('lp') : $('le')).focus(); } })); return; }
  b.append(el('p', { className: 's', textContent: Portal.user }));
  if (perr) b.append(el('p', { className: 'w', textContent: perr }));
  if (pmaps) for (const m of pmaps) { const l = layers.find(x => x.id === 'portal:' + m.id), old = l && l.portal.version !== m.version; b.append(el('div', { className: 'pm' }, el('div', {}, el('b', { textContent: m.name }), el('small', { className: 's', textContent: `${(m.count || 0).toLocaleString('en-US')} lote · ${new Date(m.updatedAt || m.version).toLocaleDateString('en-PH')}` }), ...(pmaps.some(o => o !== m && o.count === m.count && pbase(o.name) === pbase(m.name)) ? [el('span', { className: 'new', textContent: 'Mukhang doble, isa lang ang i-download' })] : []), ...(old ? [el('span', { className: 'new', textContent: 'May bagong upload' })] : [])), el('button', { className: !l || old ? 'blue' : '', textContent: pbusy === m.id ? 'Kinukuha…' : l ? 'I-update' : 'I-download', disabled: !!pbusy, onclick: () => getMap(m) }))); }
  if (pmaps && !pmaps.length) b.append(el('p', { className: 's', textContent: 'Wala pang na-upload na mapa sa Lot Map ng portal.' }));
  b.append(el('button', { textContent: pbusy === 'list' ? 'Tinitingnan…' : 'Tingnan ang bago', disabled: !!pbusy, onclick: () => syncList() }), document.createTextNode(' '), el('button', { textContent: 'Mag-logout', disabled: !!pbusy, async onclick() {
    if (!await ask('Mag-logout sa portal?', 'Mag-logout')) return; Portal.logout(); pmaps = null; perr = ''; const p = layers.filter(l => l.portal); if (p.length && await ask('Burahin din sa CP ang mga mapang galing sa portal, kasama ang mga may-ari?', 'Burahin')) { for (const l of p) { try { await tx('readwrite', s => s.delete(l.id)); } catch {} l.g.remove(); l.im.remove(); } layers = layers.filter(l => !l.portal); if (target && target.l && target.l.portal) setTarget(null); } list(); relabel(); } }));
}
async function syncList(quiet) {
  if (!Portal.user || pbusy) return; if (!navigator.onLine) { if (!quiet) toast('Kailangan ng internet para makita ang nasa portal.'); return; } pbusy = 'list'; perr = ''; portalBox();
  try { pmaps = await Portal.maps(); const n = pmaps.filter(m => { const l = layers.find(x => x.id === 'portal:' + m.id); return l && l.portal.version !== m.version; }); if (quiet && n.length) toast('May bagong upload sa portal: ' + n.map(m => m.name).join(', ') + '. Buksan ang "Mga file at mapa".', 8000); } catch (e) { if (!quiet || e.code !== 'net') perr = e.message; } pbusy = ''; portalBox();
}
async function getMap(m) {
  if (pbusy) return; if (!navigator.onLine) return toast('Kailangan ng internet para i-download ang mapa.'); pbusy = m.id; perr = ''; portalBox(); toast('Kinukuha ang ' + m.name + '…', 90000);
  try {
    const old = layers.find(x => x.id === 'portal:' + m.id); let l;
    if (old && old.portal.version === m.version) l = old; else { const d = Portal.toLayer(await Portal.lots(m, (i, n) => { if (n > 1) toast(`Kinukuha ang ${m.name}: ${i + 1} sa ${n}…`, 90000); })); l = { ...d, id: 'portal:' + m.id, name: m.name + ' (portal)', title: old ? old.title : 'Portal ' + m.name, mun: old ? old.mun : pmun(m.name), on: true, warn: [], portal: { id: m.id, version: m.version } }; }
    let own = true; try { Portal.match(l.lots, await Portal.infos(m.id)); } catch (e) { if (l !== old) Portal.match(l.lots, []); own = false; perr = 'Nakuha ang mga lote pero hindi ang mga may-ari: ' + e.message; }
    l.portal.at = Date.now(); const ok = await save(l); if (old && old !== l) { old.g.remove(); old.im.remove(); layers[layers.indexOf(old)] = l; } else if (!old) layers.push(l); if (target && target.lid === l.id) setTarget(null);
    setMun(munOf(l), true); draw(l); zoomTo(l); if (old !== l) $('panel').hidden = true; const n = l.lots.filter(k => k.i && k.i.owner).length;
    toast(ok ? `Galing sa portal: ${m.name}, ${l.lots.length.toLocaleString('en-US')} lote${own ? `, ${n.toLocaleString('en-US')} may pangalan ng may-ari` : ', pero hindi nakuha ang mga may-ari'}. Naka-save na sa CP.` : 'Nakuha pero HINDI na-save. Baka puno ang phone.', 8000);
  } catch (e) { perr = e.message; toast(e.message, 8000); } pbusy = ''; list(); relabel();
}
if (IOS && !window.MAPA_SAMPLE && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches)) $('ih').hidden = false;
$('ihx').onclick = () => $('ih').hidden = true;
$('lc').onclick = () => { $('lg').hidden = true; $('lp').value = ''; };
$('lf').onsubmit = async e => { e.preventDefault(); if ($('ls').disabled) return; if (!navigator.onLine) { $('lx').textContent = 'Kailangan ng internet para mag-login.'; return; } $('ls').disabled = true; $('ls').textContent = 'Sandali…'; $('lx').textContent = '';
  try { await Portal.login($('le').value.trim(), $('lp').value); $('lg').hidden = true; perr = ''; syncList(); } catch (x) { $('lx').textContent = x.message; } $('lp').value = ''; $('ls').disabled = false; $('ls').textContent = 'Mag-login'; };

/* offline na kalsada bawat munisipyo */
function areaBox(m) {
  const p = layers.filter(l => munOf(l) === m).flatMap(l => [...l.lots.map(x => x.c), ...l.points.map(x => x.c), ...l.lines.flat(), ...l.polys.flatMap(x => x.r), ...l.overlays.flatMap(o => o.b)]); if (!p.length) return null;
  let s = 90, w = 180, n = -90, e = -180; const add = (a, b) => { s = Math.min(s, a); n = Math.max(n, a); w = Math.min(w, b); e = Math.max(e, b); }; for (const c of p) add(c[0], c[1]);
  if (me && !me.man && Roads.D([me.lat, me.lon], [(s + n) / 2, (w + e) / 2]) < 25000) add(me.lat, me.lon); return [s - .06, w - .062, n + .06, e + .062];
}
function roadBox(m) {
  const a = roads.find(x => x.id === m), b = el('div', { className: 'rd' });
  b.append(el('p', { textContent: a ? `Kalsada offline: naka-save (${a.ways.length.toLocaleString('en-US')} daan, ${new Date(a.at).toLocaleDateString('en-PH')})` : 'Kalsada offline: wala pa. I-download habang may signal.' }), el('button', { textContent: a ? 'I-update ang kalsada' : 'I-download ang kalsada', onclick: e => getRoads(m, e.target) }), ...(a ? [document.createTextNode(' '), el('button', { textContent: 'Alisin', async onclick() { if (!await ask(`Alisin ang naka-save na kalsada ng ${m}?`, 'Alisin')) return; try { await tx('readwrite', s => s.delete(m), 'roads'); } catch {} roads = roads.filter(x => x.id !== m); list(); gridL.redraw(); relabel(); } })] : [])); return b;
}
async function getRoads(m, btn) {
  if (window.MAPA_SAMPLE) return toast('Wala ito sa preview.'); if (!navigator.onLine) return toast('Kailangan ng internet para i-download ang kalsada.'); const box = areaBox(m); if (!box) return;
  if (Roads.D([box[0], box[1]], [box[2], box[1]]) > 80000 || Roads.D([box[0], box[1]], [box[0], box[3]]) > 80000) return toast('Masyadong malawak ang mga file ng ' + m + '. Baka may punto na mali ang munisipyo.', 8000);
  btn.disabled = true; btn.textContent = 'Nagda-download…';
  try {
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: Roads.query(box) }), signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error(r.status === 429 || r.status === 504 ? 'Abala ang server. Subukan ulit pagkalipas ng ilang minuto.' : 'Hindi tinanggap ng server (' + r.status + ').');
    const j = await r.json(), a = Roads.compact(j, m, box); if (!a.ways.length) throw new Error(j.remark ? 'Hindi natapos ng server. Subukan ulit.' : 'Walang nakuhang kalsada sa lugar na ito.');
    await tx('readwrite', s => s.put(a), 'roads'); roads = roads.filter(x => x.id !== m).concat(a); toast(`Na-save ang kalsada ng ${m}: ${a.ways.length.toLocaleString('en-US')} daan.`, 7000);
  } catch (e) { toast(e.name === 'TimeoutError' ? 'Mabagal ang signal. Subukan ulit.' : e instanceof TypeError ? 'Hindi maabot ang server ng kalsada. Subukan ulit.' : e.message, 8000); }
  list(); gridL.redraw(); relabel();
}
const RGrid = L.GridLayer.extend({ createTile(c) {
  const t = document.createElement('canvas'), z = this.getTileSize(); t.width = t.height = z.x; if (c.z < 11 || (tileOK && base !== 'none')) return t; const g = t.getContext('2d'), b = this._tileCoordsToBounds(c).pad(.05), o = c.scaleBy(z); g.lineCap = g.lineJoin = 'round';
  for (const a of roads) { if (a.box[0] > b.getNorth() || a.box[2] < b.getSouth() || a.box[1] > b.getEast() || a.box[3] < b.getWest()) continue; if (!a.bb) Object.defineProperty(a, 'bb', { value: a.ways.map(w => { let s = 90, n = -90, x = 180, y = -180; for (const i of w.n) { s = Math.min(s, a.lat[i]); n = Math.max(n, a.lat[i]); x = Math.min(x, a.lon[i]); y = Math.max(y, a.lon[i]); } return [s, x, n, y]; }) });
    const hit = a.ways.filter((w, i) => { const q = a.bb[i]; return !(q[0] > b.getNorth() || q[2] < b.getSouth() || q[1] > b.getEast() || q[3] < b.getWest()) && (c.z >= 14 || w.k <= 4); });
    for (const pass of [0, 1]) for (const w of hit) { const big = w.k <= 3, W = (big ? 5 : w.k <= 6 ? 3.5 : 2) * Math.max(.5, (c.z - 10) / 6); g.lineWidth = pass ? W : W + 2; g.strokeStyle = pass ? (big ? '#ffd873' : '#fff') : '#a9b3ab'; g.beginPath(); w.n.forEach((i, k) => { const p = map.project([a.lat[i], a.lon[i]], c.z).subtract(o); k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }); g.stroke(); } }
  return t; } });
const gridL = new RGrid({ maxZoom: 22, maxNativeZoom: 19, minZoom: 5, attribution: '© OpenStreetMap contributors' });
function roadNames(b, z) {
  if (z < 16 || (tileOK && base !== 'none')) return; const seen = new Set(); let n = 0;
  for (const a of roads) for (const w of a.ways) { if (n > 30) return; const t = a.names[w.nm]; if (!t || seen.has(t)) continue; const i = w.n.find(i => b.contains([a.lat[i], a.lon[i]])); if (i === undefined) continue; seen.add(t); n++; L.marker([a.lat[i], a.lon[i]], { interactive: false, icon: L.divIcon({ className: '', iconSize: [0, 0], html: el('div', { className: 'sn', textContent: t, style: 'transform:translate(-50%,-50%);width:max-content' }) }) }).addTo(labels); }
}

/* ---- Panel ---- */
$('bl').onclick = () => { $('panel').hidden = false; $('pc').focus(); }; $('pc').onclick = () => $('panel').hidden = true;
$('file').onchange = async e => { const f = [...e.target.files]; e.target.value = ''; await addFiles(f); };
for (const b of $('base').children) b.onclick = () => setBase(b.dataset.b);
$('datum').value = datum; $('zone').value = zone;
$('datum').onchange = e => { datum = e.target.value; store.set('datum', datum); if (target) card(); }; $('zone').onchange = e => { zone = +e.target.value; store.set('zone', zone); if (target) card(); };
$('man').onclick = () => { picking = true; $('panel').hidden = true; if (target && !nav) $('card').hidden = true; toast('Tapikin sa mapa kung nasaan ka.'); };
$('ver').textContent = 'Reygun Maps v' + VERSION + '. Pang-hanap lang, hindi pang-staking o relocation.';

(async () => {
  if (window.MAPA_SAMPLE) { base = 'none'; for (const b of $('base').children) if (b.dataset.b !== 'none') b.onclick = () => toast('Wala sa preview ang Satellite at Street. Gagana ito sa naka-install na app.'); }
  setBase(base); list();
  try { layers = await tx('readonly', s => s.getAll()) || []; } catch { toast('Hindi mabuksan ang imbakan. Hindi mase-save ang mga file.'); }
  if (!layers.length && window.MAPA_SAMPLE) { const d = await fetch(window.MAPA_SAMPLE).then(r => r.json()).catch(() => null); if (d) { const l = { id: 'sample', on: true, warn: [], title: '867', mun: 'San Juan, Batangas', ...d[0] }; layers.push(l); await save(l); if (!view) { draw(l); zoomTo(l); } } }
  try { roads = (await tx('readonly', s => s.getAll(), 'roads') || []).filter(x => x.id !== '_last'); } catch {}
  loaded = true; gridL.addTo(map); layers.forEach(draw); list(); relabel(); document.body.dataset.ready = 1; Portal.load(); portalBox(); syncList(true); opened(); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(opened, 300); });
  if ('serviceWorker' in navigator && !window.MAPA_SAMPLE && !(window.Capacitor && Capacitor.isNativePlatform())) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
}
