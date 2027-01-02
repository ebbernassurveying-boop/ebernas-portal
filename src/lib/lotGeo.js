// src/lib/lotGeo.js
// ─────────────────────────────────────────────────────────────────────────────
// LOT MAP: pagbasa ng KMZ/KML, sukat, at overlap. Walang Firebase at walang React
// dito, para madaling i-test.
//
// Anyo ng isang lote:
//   { n: "4410-B", s: "folder sa KMZ", r: [[lng,lat],...], a: {owner,taxDecNo,titleNo,...}, t: "ibang text" }
// ─────────────────────────────────────────────────────────────────────────────
import { looseLot } from "./sheetRows";

// ── ZIP (KMZ) ───────────────────────────────────────────────────────────────
async function inflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

let crcTable;
function crc32(bytes) {
  if (!crcTable) crcTable = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (c >>> 1) ^ 0xedb88320 : c >>> 1; return c >>> 0; });
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export const DAMAGED = "Sira ang laman ng KMZ file na ito, kaya hindi ito tinanggap para walang maling lote. Kumuha ng ibang kopya (backup) o i-export ulit, at i-check ang USB o drive na pinanggalingan.";

export async function readKmlTexts(buffer) {
  const b = new Uint8Array(buffer);
  const decode = (bytes) => {
    const head = new TextDecoder("latin1").decode(bytes.slice(0, 200));
    const enc = (head.match(/encoding=["']([\w-]+)["']/i) || [])[1] || "utf-8";
    try { return new TextDecoder(enc).decode(bytes); } catch { return new TextDecoder().decode(bytes); }
  };
  if (!(b[0] === 0x50 && b[1] === 0x4b)) return [decode(b)];      // hindi zip = KML mismo
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
  const isKml = (name) => /\.kml$/i.test(name);
  const nameAt = (at, n) => new TextDecoder().decode(b.slice(at, at + n));
  const take = async (method, start, size, crc) => {
    const raw = b.slice(start, start + size);
    let data;
    try { data = method === 0 ? raw : await inflateRaw(raw); } catch { throw new Error(DAMAGED); }
    if (crc32(data) !== crc) throw new Error(DAMAGED);             // may nagbagong byte: posibleng maling hugis ng lote
    out.push(decode(data));
  };
  let end = -1;                                                    // buong file ang hinahanapan, kahit may sobrang laman sa dulo
  for (let i = b.length - 22; i >= 0; i--) if (b[i] === 0x50 && v.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end >= 0) {
    const count = v.getUint16(end + 10, true), listed = v.getUint32(end + 16, true), listSize = v.getUint32(end + 12, true);
    let p = end - listSize;                                        // tama kahit may nakadagdag sa unahan ng file
    if (p < 0 || v.getUint32(p, true) !== 0x02014b50) p = listed;
    const shift = p - listed;
    for (let k = 0; k < count && p + 46 <= b.length && v.getUint32(p, true) === 0x02014b50; k++) {
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
      const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
      const at = v.getUint32(p + 42, true) + shift;
      if (isKml(nameAt(p + 46, nl))) await take(method, at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), size, v.getUint32(p + 16, true));
      p += 46 + nl + xl + cl;
    }
  } else {
    // Walang listahan sa dulo: tanggapin lang ang KML kung buo ang mismong laman nito
    for (let p = 0; p + 30 <= b.length && v.getUint32(p, true) === 0x04034b50;) {
      const flags = v.getUint16(p + 6, true), method = v.getUint16(p + 8, true), nl = v.getUint16(p + 26, true);
      const start = p + 30 + nl + v.getUint16(p + 28, true);
      let size = v.getUint32(p + 18, true), next = start + size, crc = v.getUint32(p + 14, true);
      if (flags & 8) {                                             // nasa dulo ng laman ang sukat
        let q = start;
        while (q + 16 <= b.length && !(b[q] === 0x50 && v.getUint32(q, true) === 0x08074b50 && v.getUint32(q + 8, true) === q - start)) q++;
        size = q + 16 <= b.length ? q - start : Infinity; next = q + 16;
        if (size !== Infinity) crc = v.getUint32(q + 4, true);
      }
      if (start + size > b.length) break;
      if (isKml(nameAt(p + 30, nl))) await take(method, start, size, crc);
      p = next;
    }
    if (!out.length) throw new Error(`Putol ang file na nabasa: ${b.length.toLocaleString("en-US")} bytes lang ang nakuha at wala ang dulo nito. Kopyahin o i-download ulit ang KMZ, tapos subukan.`);
  }
  if (!out.length) throw new Error("Walang KML sa loob ng KMZ.");
  return out;
}

// ── SUKAT (WGS84, sapat para sa lote; tantiya lang) ─────────────────────────
export function metersPerDegree(lat) {
  const f = (lat * Math.PI) / 180, s = Math.sin(f), e2 = 0.00669437999014, a = 6378137, w = 1 - e2 * s * s;
  return { x: ((a / Math.sqrt(w)) * Math.cos(f) * Math.PI) / 180, y: (((a * (1 - e2)) / Math.pow(w, 1.5)) * Math.PI) / 180 };
}
export function ringArea(ring) {
  if (!ring || ring.length < 3) return 0;
  const [ox, oy] = ring[0], m = metersPerDegree(oy);
  let sum = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    sum += (p[0] - ox) * (q[1] - oy) - (q[0] - ox) * (p[1] - oy);
  }
  return Math.abs(sum / 2) * m.x * m.y;
}
export const multiArea = (multi) =>
  (multi || []).reduce((t, poly) => t + ringArea(poly[0]) - poly.slice(1).reduce((h, r) => h + ringArea(r), 0), 0);
export function bboxOf(ring) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of ring) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; }
  return [a, b, c, d];
}
export function centerOf(ring) {
  const [ox, oy] = ring[0];
  let s = 0, cx = 0, cy = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i], q = ring[(i + 1) % ring.length];
    const px = p[0] - ox, py = p[1] - oy, qx = q[0] - ox, qy = q[1] - oy, k = px * qy - qx * py;
    s += k; cx += (px + qx) * k; cy += (py + qy) * k;
  }
  if (!s) { const b = bboxOf(ring); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }
  return [ox + cx / (3 * s), oy + cy / (3 * s)];
}
export function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
export function distanceM(a, b) {
  const m = metersPerDegree(a[1]);
  return Math.hypot((a[0] - b[0]) * m.x, (a[1] - b[1]) * m.y);
}

// Hinahati ang mapa sa maliliit na kahon para hindi isa-isahin ang libo-libong lote
export function makeGrid(lots, cell = 0.002) {
  const map = new Map();
  lots.forEach((l, i) => {
    const b = l.b || bboxOf(l.r);
    // Napakalaking hugis (hal. hangganan ng bayan): limitado ang kahon
    for (let x = Math.floor(b[0] / cell); x <= Math.floor(b[2] / cell); x++)
      for (let y = Math.floor(b[1] / cell); y <= Math.floor(b[3] / cell); y++) {
        const k = `${x}:${y}`;
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(i);
      }
  });
  return { map, at: ([x, y]) => map.get(`${Math.floor(x / cell)}:${Math.floor(y / cell)}`) || [] };
}

// ── KML → MGA LOTE ──────────────────────────────────────────────────────────
const FIELD_KEYS = {
  lot: /^(lot|lot_?no|lot_?num(ber)?|lotno\.?|lot_id)$/i,
  plan: /^(survey_?plan|plan_?no|survey_?no|survey_?plan_?no)$/i,
  areaRec: /^(area|lot_?area|area_?sq_?m)$/i,
  notes: /^remarks$/i,
  owner: /^(owner|claimant|survey(ed)?_? ?claimant|name_of_(owner|claimant)|may-?ari|client)$/i,
  taxDecNo: /^(td|td_?no|tax_?dec|tax_?dec(laration)?_?(no|number)?|arp_?no)$/i,
  titleNo: /^(title|title_?no|tct|tct_?no|oct|oct_?no)$/i,
  location: /^(barangay|brgy|location|barangay_?na(me)?|brgy_?name)$/i,
};
const GENERIC = /^(|0|untitled.*|(closed )?(lw)?poly(gon|line)?s?\s*\d*|path\s*\d*|line(string)?\s*\d*|hatch.*|shape\s*\d*|feature\s*\d*|placemark\s*\d*|region|boundary|none|null)$/i;
const kids = (el, name) => Array.from(el.children || []).filter((c) => c.localName === name);
const childText = (el, name) => (kids(el, name)[0]?.textContent || "").trim();
// Isang ikot lang sa bawat Placemark; mabagal ang paulit-ulit na paghahanap sa libo-libong lote
function indexOf(el) {
  const m = {}, list = el.getElementsByTagName("*");
  for (const e of Array.from(list)) (m[e.localName] = m[e.localName] || []).push(e);
  return (name) => m[name] || [];
}
const all = (el, name) => Array.from(el.getElementsByTagNameNS("*", name));
const stripHtml = (s) => String(s || "").replace(/<br\s*\/?>|<\/(tr|p|div|li)>/gi, "\n").replace(/<\/t[dh]>/gi, ": ").replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
export const cleanLotName = (s) => String(s || "").replace(/\s+/g, " ").trim().replace(/^lot\s*(no\.?|#)?\s*[:.]?\s*(?=[\w])/i, "");

const coords = (text) => {
  const out = [];
  for (const part of String(text || "").trim().split(/\s+/)) {
    const [x, y] = part.split(",").map(Number);
    if (Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) <= 180 && Math.abs(y) <= 90) {
      const p = [Math.round(x * 1e8) / 1e8, Math.round(y * 1e8) / 1e8], last = out[out.length - 1];
      if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push(p);
    }
  }
  return out;
};

function attributes(pm, get) {
  const pairs = [];
  get("SimpleData").forEach((d) => pairs.push([d.getAttribute("name"), d.textContent]));
  get("Data").forEach((d) => pairs.push([d.getAttribute("name"), childText(d, "value")]));
  // ArcGIS: <tr><td>LotNumber</td><td>31451</td></tr>
  for (const row of childText(pm, "description").match(/<tr\b[^>]*>(?:(?!<tr\b)[\s\S])*?<\/tr>/gi) || []) {
    const c = (row.match(/<td\b[^>]*>[\s\S]*?<\/td>/gi) || []).map((x) => stripHtml(x).replace(/:\s*$/, "").replace(/\s+/g, " ").trim());
    if (c.length === 2) pairs.push(c);
  }
  const desc = stripHtml(childText(pm, "description"));
  desc.split(/\n/).forEach((line) => { const m = line.match(/^\s*([^:=]{2,30})\s*[:=]\s*(.+?)[\s:]*$/); if (m) pairs.push([m[1], m[2]]); });
  const a = {};
  for (const [k, v] of pairs) {
    const val = String(v || "").trim();
    if (!val) continue;
    for (const [f, re] of Object.entries(FIELD_KEYS)) if (!a[f] && !/^(<null>|null|none|n\/a)$/i.test(val) && re.test(String(k || "").trim().replace(/[\s.]+/g, "_").replace(/_$/, ""))) a[f] = val;
  }
  return a;
}

/** @returns {{lots, noNumber, openLines, images, links}} */
export function parseKml(texts, Parser = DOMParser) {
  const polys = [], labels = [];
  let openLines = 0, images = 0, links = 0;
  const folders = new Map();      // tandaan ang pangalan ng folder; mabagal kung uulitin kada lote
  const folderName = (f) => { if (!folders.has(f)) folders.set(f, childText(f, "name")); return folders.get(f); };
  for (const text of texts) {
    let doc = new Parser().parseFromString(text, "text/xml");
    // May ibang program na gumagamit ng gx: nang hindi idineklara
    if (doc.getElementsByTagName("parsererror").length) doc = new Parser().parseFromString(text.replace(/<(\/?)\w+:/g, "<$1").replace(/\s\w+:\w+=("[^"]*"|'[^']*')/g, ""), "text/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("Hindi mabasa ang KML sa loob ng file.");
    images += all(doc, "GroundOverlay").length;
    links += all(doc, "NetworkLink").length;
    for (const pm of all(doc, "Placemark")) {
      const name = childText(pm, "name"), get = indexOf(pm), a = attributes(pm, get);
      const path = [];
      for (let p = pm.parentNode; p && p.localName; p = p.parentNode) if (p.localName === "Folder") path.unshift(folderName(p));
      const s = path.filter(Boolean).pop() || "";
      const add = (r) => {
        const f = r[0], l = r[r.length - 1];
        if (r.length > 3 && f[0] === l[0] && f[1] === l[1]) r = r.slice(0, -1);
        if (r.length >= 3 && ringArea(r) > 0.5) polys.push({ name, a, s, r, b: bboxOf(r) });
      };
      for (const pg of get("Polygon")) {
        const outer = all(pg, "outerBoundaryIs")[0];
        if (outer) add(coords(all(outer, "coordinates")[0]?.textContent));
      }
      for (const ls of [...get("LineString"), ...get("LinearRing").filter((x) => !/BoundaryIs$/.test(x.parentNode.localName))]) {
        const r = coords(all(ls, "coordinates")[0]?.textContent);
        // Saradong linya (hanggang 5 cm ang pagitan ng dulo) = lote
        if (r.length > 3 && distanceM(r[0], r[r.length - 1]) <= 0.05) add([...r.slice(0, -1), r[0]]);
        else if (r.length > 1) openLines++;
      }
      for (const pt of get("Point")) {
        const c = coords(all(pt, "coordinates")[0]?.textContent)[0];
        if (c && name) labels.push({ c, name });
      }
    }
  }

  // Pangalang paulit-ulit sa napakaraming hugis = pangalan ng layer, hindi lot no.
  const freq = new Map();
  polys.forEach((p) => freq.set(p.name, (freq.get(p.name) || 0) + 1));
  const isLayer = (n) => GENERIC.test(n) || (freq.get(n) > 5 && freq.get(n) > polys.length * 0.2);

  const inside = polys.map(() => []);
  if (labels.length) {
    const grid = makeGrid(polys);
    for (const l of labels) {
      let best = -1, area = Infinity;           // pinakamaliit na loteng may sakop sa text
      for (const i of grid.at(l.c)) if (inRing(l.c, polys[i].r)) { const x = ringArea(polys[i].r); if (x < area) { best = i; area = x; } }
      if (best >= 0) inside[best].push(l.name.trim());
    }
  }
  let noNumber = 0;
  const lots = polys.map((p, i) => {
    const { lot, ...a } = p.a;
    const texts2 = inside[i];
    const num = texts2.find((t) => /\d/.test(t) && !/sq\.?\s*m|has?\.|area/i.test(t));
    const n = cleanLotName(lot || (!isLayer(p.name) ? p.name : "") || num || "");
    if (!n) noNumber++;
    const rest = texts2.filter((t) => t !== num || lot || !isLayer(p.name)).filter((t) => cleanLotName(t) !== n);
    return { n, s: p.s, r: p.r, ...(Object.keys(a).length ? { a } : {}), ...(rest.length ? { t: rest.slice(0, 4).join(" / ") } : {}) };
  });
  return { lots, noNumber, openLines, images, links };
}

/** Mga survey plan sa mapa, pinakamarami muna: [["CAD 500-D", 7966], ...] */
export const planName = (l) => String(l?.a?.plan || "").toUpperCase().replace(/\s*-\s*/g, "-").replace(/^([A-Z]+)-(?=\d)/, "$1 ").replace(/^([A-Z]+)\s+-?/, "$1 ").replace(/\s+/g, " ").trim();
export function plansOf(lots) {
  const m = new Map();
  lots.forEach((l) => { const p = planName(l); if (p) m.set(p, (m.get(p) || 0) + 1); });
  return [...m].sort((a, b) => b[1] - a[1]);
}

/** Dagdag na impormasyon na hindi sine-save: hangganan, gitna, sukat. */
export const prepareLots = (lots) =>
  (lots || []).map((l, i) => ({ ...l, i, b: bboxOf(l.r), c: centerOf(l.r), area: ringArea(l.r) }));

/** Idagdag ang mga bagong lote sa mapang nandoon na. Papalitan lang ang lote kapag pareho ang lot no., hindi magkaiba ang plan,
 *  at talagang magkapatong ang puwesto. Ang hindi sigurado ay idinadagdag, hindi ipinapalit. Walang nabubura sa iba. */
export function mergeLots(old, add) {
  const out = old.slice(), by = new Map(), used = new Set(), key = (l) => looseLot(l.n); let added = 0, replaced = 0;
  old.forEach((l, i) => { const k = key(l); if (!by.has(k)) by.set(k, []); by.get(k).push(i); });
  add.forEach((l) => {
    const c = centerOf(l.r), p = planName(l); let best = -1, d = Infinity;
    for (const i of by.get(key(l)) || []) {
      const o = old[i], oc = centerOf(o.r), x = distanceM(c, oc), op = planName(o);
      if (used.has(i) || (p && op && p !== op) || x >= d) continue;
      if (key(l) ? x < 20 || inRing(c, o.r) || inRing(oc, l.r) : x < 0.5) { best = i; d = x; }
    }
    if (best < 0) { out.push(l); added++; return; }
    used.add(best); replaced++; out[best] = { ...old[best], ...l, ...(old[best].a || l.a ? { a: { ...old[best].a, ...l.a } } : {}) };
  });
  return { lots: out, added, replaced };
}

// ── OVERLAP ─────────────────────────────────────────────────────────────────
export const overlapKey = (a, b) => [a, b].map((l) => `${looseLot(l.n) || "X"}_${l.c[0].toFixed(4)}_${l.c[1].toFixed(4)}`).sort().join("__");

/**
 * @returns {Promise<{pairs:[{a,b,area,shape,key}], duplicates:Set<number>}>}
 * duplicates = kopya ng ibang lote (parehong lot no. at halos parehong hugis)
 */
export async function findOverlaps(lots, clip, { minSqm = 10, onProgress } = {}) {
  const grid = makeGrid(lots), seen = new Set(), pairs = [], duplicates = new Set();
  let done = 0, tick = Date.now();
  for (const list of grid.map.values()) {
    for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) {
      const i = Math.min(list[x], list[y]), j = Math.max(list[x], list[y]), id = i * lots.length + j;
      if (seen.has(id)) continue;
      seen.add(id);
      const a = lots[i], b = lots[j];
      if (a.b[0] >= b.b[2] || b.b[0] >= a.b[2] || a.b[1] >= b.b[3] || b.b[1] >= a.b[3]) continue;
      let shape;
      // Inililipat malapit sa 0,0 para eksakto ang kwenta sa maliliit na lote
      const [ox, oy] = a.r[0], move = (r) => [r.map(([p, q]) => [(p - ox) * 1e5, (q - oy) * 1e5])];
      try { shape = clip.intersection(move(a.r), move(b.r)); } catch { continue; }
      if (!shape.length) continue;
      shape = shape.map((poly) => poly.map((r) => r.map(([p, q]) => [p / 1e5 + ox, q / 1e5 + oy])));
      const area = multiArea(shape);
      if (a.n && looseLot(a.n) === looseLot(b.n) && area > 0.9 * Math.max(a.area, b.area)) { duplicates.add(j); continue; }
      if (area >= minSqm) pairs.push({ a, b, area, shape, key: overlapKey(a, b) });
    }
    done++;
    if (Date.now() - tick > 40) { onProgress?.(done / grid.map.size); await new Promise((r) => setTimeout(r, 0)); tick = Date.now(); }
  }
  return { pairs: pairs.filter((p) => !duplicates.has(p.a.i) && !duplicates.has(p.b.i)).sort((p, q) => q.area - p.area), duplicates };
}

// ── DATOS NG MAY-ARI ↔ LOTE ─────────────────────────────────────────────────
/** Tinutugma ang naka-save na datos sa lote: parehong lot no. at pinakamalapit (hanggang 200 m). */
export function matchInfo(lots, infos) {
  const byNo = new Map();
  lots.forEach((l) => { const k = looseLot(l.n); if (!byNo.has(k)) byNo.set(k, []); byNo.get(k).push(l); });
  const map = new Map(), lost = [];
  for (const info of infos || []) {
    let best = null, d = 200;
    for (const l of byNo.get(looseLot(info.lotNo)) || []) {
      const x = info.at ? distanceM(info.at, l.c) : 0;
      if (x <= d && !(map.has(l.i) && map.get(l.i).d <= x)) { best = l; d = x; }
    }
    if (best) { if (map.has(best.i)) lost.push(map.get(best.i).info); map.set(best.i, { info, d }); } else lost.push(info);
  }
  return { byLot: new Map([...map].map(([i, v]) => [i, v.info])), lost };
}

const bare = (s) => String(s || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9]+/g, " ").trim();
export const munId = (name) => bare(name).replace(/ /g, "_");

export function searchLots(lots, byLot, query, max = 60) {
  const q = bare(query), lq = looseLot(query);
  if (!q) return [];
  const exact = [], starts = [], rest = [];
  for (const l of lots) {
    const no = looseLot(l.n), d = { ...(l.a || {}), ...(byLot.get(l.i) || {}) };
    if (lq && no === lq) exact.push(l);
    else if (lq && /\d/.test(lq) && no.startsWith(lq)) starts.push(l);
    else if (bare(`${d.owner || ""} ${d.taxDecNo || ""} ${d.titleNo || ""} ${d.plan || ""} ${l.t || ""}`).includes(q)) rest.push(l);
  }
  return [...exact, ...starts, ...rest].slice(0, max);
}

/**
 * Ang lot no. sa mga case ay madalas may kasamang plano o marami:
 *   "1-E, CSD-0033063 (OLT)" → ["1-E"]      "1222 , 1248 & 1249" → ["1222","1248","1249"]
 */
export function lotNumbers(text) {
  return String(text || "").split(/[,;&/]|\bAND\b|\bAT\b/i).map((x) => cleanLotName(x))
    .filter((x) => /\d/.test(x) && !/^(C[SA]D|P[SL][DUS]|PCS|PLS|GSS|LRC|BLK|BLOCK|PHASE|SWO|H-|F-|FP|AP|MSI|CCS|CCN|RS)\b/i.test(x));
}

/** Mga case sa portal na puwedeng tumugma: parehong lot no. AT nabanggit ang munisipyo. */
export function casesForLot(caseStore, lotNo, munName) {
  const k = looseLot(lotNo), m = bare(munName);
  if (!k || !m) return [];
  return Object.entries(caseStore || {}).filter(([key, d]) => {
    const lot = d?.lotNo || (key.match(/—\s+Lot\s+(.+)$/) || [])[1];
    return lotNumbers(lot).some((x) => looseLot(x) === k) && ` ${bare(d?.propertyLocation)} `.includes(` ${m} `);
  }).map(([key, d]) => ({ key, data: d }));
}

// ── EXPORT PARA SA GOOGLE EARTH ─────────────────────────────────────────────
const xml = (s) => Array.from(String(s ?? "")).filter((c) => c >= " " || c === "\n" || c === "\t").join("").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export function toKml(name, lots, byLot) {
  const rows = lots.map((l) => {
    const d = { ...(l.a || {}), ...(byLot.get(l.i) || {}) };
    const data = [["LOT_NO", l.n], ["OWNER", d.owner], ["TAX_DEC_NO", d.taxDecNo], ["TITLE_NO", d.titleNo], ["BARANGAY", d.location], ["SURVEY_PLAN", d.plan], ["AREA", d.areaRec], ["REMARKS", d.notes]]
      .filter(([, v]) => v).map(([k, v]) => `<Data name="${k}"><value>${xml(v)}</value></Data>`).join("");
    const ring = [...l.r, l.r[0]].map((p) => `${p[0]},${p[1]},0`).join(" ");
    return `<Placemark><name>${xml(l.n)}</name><styleUrl>#lot</styleUrl><ExtendedData>${data}</ExtendedData><Polygon><outerBoundaryIs><LinearRing><coordinates>${ring}</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${xml(name)}</name><Style id="lot"><LineStyle><color>ff00ffff</color><width>1.5</width></LineStyle><PolyStyle><color>1a00ffff</color></PolyStyle></Style>${rows.join("\n")}</Document></kml>`;
}

// ── PAGPAPALIIT BAGO I-SAVE (gzip + hati-hati, dahil 1 MB ang limit ng Firestore) ──
export async function packLots(lots, size = 700000) {
  const bytes = new Uint8Array(await new Response(new Blob([JSON.stringify(lots)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 32768) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768));
  const s = btoa(bin), out = [];
  for (let i = 0; i < s.length; i += size) out.push(s.slice(i, i + size));
  return out;
}
export async function unpackLots(parts) {
  const bin = atob(parts.join("")), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text());
}
