import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  readKmlTexts, parseKml, prepareLots, findOverlaps, matchInfo, searchLots, casesForLot, munId, toKml, inRing, plansOf, planName, mergeLots,
} from "../../lib/lotGeo";
import { looseLot } from "../../lib/sheetRows";
import { nextBlank } from "../../lib/lotInput";
import QuickInput from "./QuickInput";
import RtkField from "./RtkField";
import { getCaseStatus } from "../../lib/caseStatus";

/* LOT MAP: projection map ng bawat munisipyo sa ibabaw ng satellite.
   Pindutin ang lote → window na may may-ari, Tax Dec, Title (puwedeng i-edit).
   Ang `store` ang bahala sa pag-save (src/lib/lotStore.js). */

const CDN = "https://cdn.jsdelivr.net/npm/";
const LIBS = {
  L: ["leaflet@1.9.4/dist/leaflet.js", "sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH"],
  polygonClipping: ["polygon-clipping@0.15.7/dist/polygon-clipping.umd.min.js", "sha384-2gzcIyrtB96QDjrxsFcJ1O461CWiXJ8fiHgIkJLwTgy4WTktHXTOXt4dviXz9Y5Q"],
};
const LEAFLET_CSS = ["leaflet@1.9.4/dist/leaflet.css", "sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H"];
const loading = {};
function loadLib(name) {
  if (window[name]) return Promise.resolve(window[name]);
  if (!loading[name]) loading[name] = new Promise((ok, bad) => {
    const [path, integrity] = LIBS[name], s = document.createElement("script");
    Object.assign(s, { src: CDN + path, integrity, crossOrigin: "anonymous", onload: () => ok(window[name]) });
    s.onerror = () => { delete loading[name]; s.remove(); bad(new Error("Hindi ma-load ang mapa. Tingnan ang internet.")); };
    document.head.appendChild(s);
  });
  return loading[name];
}
function loadLeafletCss() {
  if (window.L || document.getElementById("leaflet-css")) return;
  const l = document.createElement("link");
  Object.assign(l, { id: "leaflet-css", rel: "stylesheet", href: CDN + LEAFLET_CSS[0], integrity: LEAFLET_CSS[1], crossOrigin: "anonymous" });
  document.head.appendChild(l);
}

const FIELDS = [
  ["owner", "Pangalan ng may-ari"], ["taxDecNo", "Tax Declaration No."], ["titleNo", "Title No. (OCT/TCT)"],
  ["contact", "Contact No."], ["location", "Barangay"],
];
const REVIEW = { check: "Iche-check", ok: "OK lang", problem: "May problema" };
const STATUS = { not_surveyed: "Hindi pa nasu-survey", process: "On process", pending: "Pending, kailangan ng aksyon", done: "Tapos na" };
const sqm = (n) => `${Number(n || 0).toLocaleString("en-PH", { maximumFractionDigits: n < 100 ? 1 : 0 })} sqm`;
const label = (l) => (l.n ? `Lot ${l.n}` : "Walang lot no.");
const MAX_DRAW = 6000;
const remember = (v) => { try { if (v === undefined) return localStorage.getItem("lotmap_mun") || ""; localStorage.setItem("lotmap_mun", v); } catch { /* private mode */ } return ""; };

const CSS = `
.lm { display:flex; flex-direction:column; gap:12px; color:#eaf1f8; }
.lm button, .lm input, .lm select, .lm textarea { font-family:inherit; }
.lm-bar { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
.lm-in { min-height:42px; padding:8px 12px; border-radius:12px; border:1px solid rgba(255,255,255,.16); background:#14273a; color:#eaf1f8; font-size:14px; }
.lm-in::placeholder { color:rgba(222,234,246,.5); }
.lm-btn { min-height:42px; padding:8px 14px; border-radius:12px; border:1px solid rgba(255,255,255,.16); background:transparent; color:#eaf1f8; font-size:13px; font-weight:600; cursor:pointer; }
.lm-btn:hover { background:rgba(255,255,255,.07); } .lm-btn[aria-pressed=true], .lm-btn.main { background:#fff; color:#0c1a29; }
.lm-btn:disabled { opacity:.5; cursor:default; }
.lm :focus-visible { outline:2px solid #fbbf24; outline-offset:2px; }
.lm-stage { position:relative; height:calc(100vh - 284px); min-height:380px; border-radius:16px; overflow:hidden; background:#122334; isolation:isolate; }
.lm-map { position:absolute; inset:0; z-index:0; background:#122334; }
.lm-win { position:absolute; z-index:5; top:12px; right:12px; width:340px; max-width:calc(100% - 24px); max-height:calc(100% - 24px); overflow-y:auto; background:#14273a; border:1px solid rgba(255,255,255,.2); border-radius:16px; padding:16px; box-shadow:0 12px 40px rgba(0,0,0,.45); }
.lm-list { position:absolute; z-index:4; top:12px; left:54px; width:300px; max-width:calc(100% - 66px); max-height:calc(100% - 24px); overflow-y:auto; background:#14273a; border:1px solid rgba(255,255,255,.2); border-radius:14px; }
.lm-row { display:block; width:100%; text-align:left; padding:11px 14px; min-height:44px; background:none; border:0; border-bottom:1px solid rgba(255,255,255,.09); color:#eaf1f8; font-size:14px; cursor:pointer; }
.lm-row:hover { background:rgba(255,255,255,.06); }
.lm-dim { color:rgba(222,234,246,.68); font-size:12.5px; line-height:1.5; }
.lm-field { display:block; margin-top:10px; font-size:12.5px; color:rgba(222,234,246,.75); }
.lm-field .lm-in { display:block; width:100%; margin-top:4px; }
.lm-tag { background:none; border:0; box-shadow:none; color:#fff; font:600 11px/1.25 'Sora',sans-serif; text-align:center; text-shadow:0 0 3px #000,0 0 3px #000,0 1px 2px #000; padding:0; white-space:nowrap; width:max-content; overflow-wrap:normal; }
.lm .leaflet-control-layers { padding:6px 10px; color:#1a2b22; font:13px/1.7 'Sora',sans-serif; border-radius:10px; }
.lm-tag:before { display:none; }
.lm-msg { padding:11px 14px; border-radius:12px; font-size:13px; line-height:1.5; border:1px solid rgba(251,191,36,.4); }
.lm-msg.bad { border-color:rgba(251,113,133,.5); color:#fecdd3; }
@media (max-width:640px) {
  .lm-stage { height:calc(100vh - 250px); min-height:420px; }
  .lm-win { top:auto; bottom:0; left:0; right:0; width:auto; max-width:none; max-height:72%; border-radius:16px 16px 0 0; }
  .lm-list { left:8px; right:8px; top:8px; width:auto; max-width:none; max-height:60%; }
  .lm-in, .lm-field .lm-in { font-size:16px; }
}`;

export default function LotMapPage({ store, caseStore = {}, isAdmin = false, onOpenCase }) {
  const [maps, setMaps] = useState(null);
  const [mun, setMun] = useState(remember());
  const [lots, setLots] = useState([]);
  const [infos, setInfos] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState(null);             // { bad, text }
  const [q, setQ] = useState("");
  const [allResults, setAllResults] = useState(null);
  const [sel, setSel] = useState(null);             // index ng piniling lote
  const [choices, setChoices] = useState(null);     // mga lote sa iisang pindot
  const [labels, setLabels] = useState(true);
  const [overlaps, setOverlaps] = useState(null);
  const [minSqm, setMinSqm] = useState(100);
  const [showList, setShowList] = useState(false);
  const [quick, setQuick] = useState(false);
  const [plan, setPlan] = useState("");             // filter: isang survey plan lang
  const [draft, setDraft] = useState(null);         // KMZ na sinusuri bago i-save
  const [mapReady, setMapReady] = useState(false);
  const [rtk, setRtk] = useState(false);            // listahan ng nasukat sa field
  const box = useRef(null), map = useRef(null), layers = useRef({}), fileRef = useRef(null), dirty = useRef(false), jump = useRef(null);

  const fail = useCallback((e) => {
    const code = e?.code || "";
    setBusy("");
    setMsg({ bad: true, text: code === "permission-denied" ? "Hindi pinapayagan ng Firestore Rules ang Lot Map. Kailangang idagdag ang lotMaps, lotMapParts, lotMapIndex, lotInfo at lotOverlaps." : e?.message || "May error." });
  }, []);

  // ── MAPA ──
  useEffect(() => {
    let dead = false;
    loadLeafletCss();
    loadLib("L").then((L) => {
      if (dead || map.current) return;
      const m = L.map(box.current, { preferCanvas: true, zoomControl: true, maxZoom: 21 }).setView([16.0, 120.0], 9);
      const sat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { maxZoom: 21, maxNativeZoom: 18, attribution: "Satellite: Esri, Maxar, Earthstar Geographics" }).addTo(m);
      const street = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 21, maxNativeZoom: 19, attribution: "© OpenStreetMap contributors" });
      L.control.layers({ Satellite: sat, Kalsada: street }, null, { position: "bottomleft", collapsed: false }).addTo(m);
      L.control.scale({ imperial: false, position: "bottomright" }).addTo(m);
      layers.current = { L, lots: L.layerGroup().addTo(m), over: L.layerGroup().addTo(m), sel: L.layerGroup().addTo(m), tags: L.layerGroup().addTo(m) };
      map.current = m;
      setMapReady(true);
    }).catch(fail);
    return () => { dead = true; map.current?.remove(); map.current = null; };
  }, [fail]);

  useEffect(() => store.listenMaps((l) => setMaps([...l].sort((a, b) => a.name.localeCompare(b.name))), (e) => { setMaps([]); fail(e); }), [store, fail]);
  const current = (maps || []).find((m) => m.id === mun);

  // ── PILING MUNISIPYO ──
  const version = current?.version;
  useEffect(() => {
    setLots([]); setSel(null); setChoices(null); setOverlaps(null); setShowList(false); setPlan(""); dirty.current = false;
    if (!version) return undefined;
    let dead = false;
    setBusy(`Binubuksan ang ${current.name}...`);
    store.loadLots(current).then((l) => { if (!dead) { setLots(prepareLots(l)); setBusy(""); } }).catch((e) => !dead && fail(e));
    return () => { dead = true; };
  }, [mun, version, store, fail]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setInfos([]); setReviews([]);
    if (!mun) return undefined;
    const a = store.listenInfo(mun, setInfos, fail), b = store.listenReviews(mun, setReviews, fail);
    return () => { a(); b(); };
  }, [mun, store, fail]);

  const shownLots = useMemo(() => (draft ? prepareLots(draft.lots) : lots), [draft, lots]);
  const { byLot, lost } = useMemo(() => matchInfo(shownLots, draft ? [] : infos), [shownLots, infos, draft]);
  const dataOf = useCallback((l) => ({ ...(l.a || {}), ...(byLot.get(l.i) || {}) }), [byLot]);
  const plans = useMemo(() => plansOf(shownLots), [shownLots]);
  const hidden = useMemo(() => {
    const h = new Set(overlaps?.duplicates || []);
    if (plan) shownLots.forEach((l) => { if (planName(l) !== plan) h.add(l.i); });
    return h;
  }, [overlaps, plan, shownLots]);
  const pairs = useMemo(() => (overlaps?.pairs || []).filter((p) => !plan || (planName(p.a) === plan && planName(p.b) === plan)), [overlaps, plan]);

  const canLeave = () => !dirty.current || window.confirm("May hindi pa na-save sa lote. Itatapon ba?");
  const select = useCallback((i, zoom) => {
    if (dirty.current && !window.confirm("May hindi pa na-save sa lote. Itatapon ba?")) return;
    dirty.current = false;
    setSel(i); setChoices(null);
    const l = shownLots[i];
    if (l && zoom && map.current) {
      setQ(""); setAllResults(null);
      // Sa phone, nasa ibaba ang window kaya iniaangat ang lote
      const phone = window.innerWidth <= 640;
      map.current.fitBounds([[l.b[1], l.b[0]], [l.b[3], l.b[2]]], { maxZoom: 19, paddingTopLeft: [40, 40], paddingBottomRight: phone ? [40, box.current.clientHeight * 0.7] : [380, 40] });
    }
  }, [shownLots]);

  // Unang bukas: ipakita ang buong munisipyo (hindi sinasama ang mga loteng ligaw ang puwesto)
  useEffect(() => {
    if (!mapReady || !shownLots.length) return;
    const wanted = jump.current; jump.current = null;
    if (wanted) {
      const hit = shownLots.find((l) => looseLot(l.n) === looseLot(wanted));
      if (hit) { select(hit.i, true); return; }
    }
    const mid = (k) => shownLots.map((l) => l.c[k]).sort((a, b) => a - b), xs = mid(0), ys = mid(1), at = (a, p) => a[Math.floor((a.length - 1) * p)];
    map.current.fitBounds([[at(ys, 0.02), at(xs, 0.02)], [at(ys, 0.98), at(xs, 0.98)]], { padding: [30, 30], maxZoom: 18 });
  }, [shownLots, mapReady]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── PAGGUHIT: ang nasa screen lang ──
  useEffect(() => {
    const m = map.current;
    if (!mapReady || !m) return undefined;
    const { L, lots: g, tags } = layers.current;
    const draw = () => {
      g.clearLayers(); tags.clearLayers();
      const v = m.getBounds(), w = v.getWest(), e = v.getEast(), s = v.getSouth(), n = v.getNorth();
      const px = m.getSize().x / (e - w);
      const seen = shownLots.filter((l) => l.b[0] < e && l.b[2] > w && l.b[1] < n && l.b[3] > s && !hidden?.has(l.i));
      const list = seen.length > MAX_DRAW ? [...seen].sort((a, b) => b.area - a.area).slice(0, MAX_DRAW) : seen;
      for (const l of list) {
        const has = !!dataOf(l).owner;
        L.polygon(l.r.map(([x, y]) => [y, x]), { interactive: false, color: has ? "#34d399" : "#fde047", weight: 1.4, fillColor: "#34d399", fillOpacity: has ? 0.16 : 0 }).addTo(g);
      }
      if (labels) {
        const big = list.filter((l) => l.n && (l.b[2] - l.b[0]) * px > 38);
        if (big.length <= 350) for (const l of big) {
          const el = document.createElement("div"), name = document.createElement("div"), wide = (l.b[2] - l.b[0]) * px > 95;
          name.textContent = l.n; el.appendChild(name);
          const owner = dataOf(l).owner;
          if (wide && owner) { const o = document.createElement("div"); o.textContent = owner; Object.assign(o.style, { fontWeight: 400, maxWidth: "120px", overflow: "hidden", textOverflow: "ellipsis" }); el.appendChild(o); }
          L.tooltip({ permanent: true, direction: "center", className: "lm-tag", interactive: false }).setLatLng([l.c[1], l.c[0]]).setContent(el).addTo(tags);
        }
      }
    };
    draw();
    m.on("moveend", draw);
    return () => m.off("moveend", draw);
  }, [mapReady, shownLots, labels, dataOf, hidden]);

  useEffect(() => {
    if (!mapReady) return undefined;
    const m = map.current;
    const click = (ev) => {
      const p = [ev.latlng.lng, ev.latlng.lat];
      const hit = shownLots.filter((l) => p[0] >= l.b[0] && p[0] <= l.b[2] && p[1] >= l.b[1] && p[1] <= l.b[3] && !hidden?.has(l.i) && inRing(p, l.r)).sort((a, b) => a.area - b.area);
      if (hit.length > 1) { if (canLeave()) { dirty.current = false; setSel(null); setChoices(hit.map((l) => l.i)); } } else select(hit.length ? hit[0].i : null);
    };
    m.on("click", click);
    return () => m.off("click", click);
  }, [mapReady, shownLots, hidden, select]);

  useEffect(() => {
    if (!mapReady) return;
    const { L, sel: g } = layers.current; g.clearLayers();
    const l = shownLots[sel];
    if (l) L.polygon(l.r.map(([x, y]) => [y, x]), { interactive: false, color: "#fff", weight: 4, fill: false }).addTo(g);
  }, [sel, shownLots, mapReady]);

  useEffect(() => {
    if (!mapReady) return;
    const { L, over: g } = layers.current; g.clearLayers();
    pairs.forEach((p) => {
      if (reviews.find((r) => r.id === `${mun}__${p.key}`)?.status === "ok") return;
      L.polygon(p.shape.map((poly) => poly.map((r) => r.map(([x, y]) => [y, x]))), { interactive: false, color: "#ef4444", weight: 2, fillColor: "#ef4444", fillOpacity: 0.55 }).addTo(g);
    });
  }, [pairs, reviews, mun, mapReady]);

  // ── MGA GAWAIN ──
  const saveLot = async (l, values) => {
    const old = byLot.get(l.i);
    const id = old?.id || `${mun}__${looseLot(l.n) || "X"}__${l.c[1].toFixed(5)}_${l.c[0].toFixed(5)}`;
    const { id: _drop, ...before } = old || {};
    await store.saveInfo(id, { ...(l.a || {}), ...before, ...values, mun, lotNo: l.n, at: l.c, updatedAt: Date.now() }, old, current.name);
  };
  const pickMun = (id, lotNo) => {
    if (!canLeave()) return;
    dirty.current = false; setDraft(null); setAllResults(null); setQ(""); setMsg(null); setQuick(false);
    if (id === mun && lotNo) { const h = lots.find((l) => looseLot(l.n) === looseLot(lotNo)); if (h) select(h.i, true); return; }
    jump.current = lotNo || null; remember(id); setMun(id);
  };
  const checkOverlap = async () => {
    setBusy("Hinahanap ang overlap..."); setMsg(null);
    try {
      const clip = await loadLib("polygonClipping");
      const r = await findOverlaps(shownLots, clip, { minSqm: Math.max(0, Number(minSqm) || 0), onProgress: (p) => setBusy(`Hinahanap ang overlap... ${Math.round(p * 100)}%`) });
      setOverlaps(r); setShowList(true); setBusy("");
    } catch (e) { fail(e); }
  };
  const openFile = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f || !canLeave()) return;
    dirty.current = false;
    setBusy("Binabasa ang file... Puwedeng umabot ng ilang segundo."); setMsg(null); setSel(null); setChoices(null); setOverlaps(null); setShowList(false);
    try {
      await new Promise((ok) => setTimeout(ok, 60));      // para lumabas muna ang mensahe
      const r = parseKml(await readKmlTexts(await f.arrayBuffer()));
      if (!r.lots.length) throw new Error(
        r.images ? "Larawan ang laman ng KMZ na ito, hindi mga hugis ng lote. Kailangan ang KMZ na galing sa CAD o GIS."
        : r.links ? "Link lang ang laman ng KMZ na ito. Sa Google Earth, i-save ulit ang mismong folder bilang KMZ."
        : r.openLines ? `May ${r.openLines} linya sa KMZ pero walang saradong hugis ng lote. Isara muna ang mga polyline sa CAD bago i-export.`
        : "Walang nakitang lote sa file.");
      setDraft({ ...r, name: f.name.replace(/\.(kmz|kml)$/i, "").replace(/[_-]+/g, " ").trim(), file: f.name });
      setBusy("");
    } catch (x) { fail(new Error(`${f.name}: ${x?.message || "hindi mabasa"}`)); }
  };
  const saveDraft = async () => {
    const name = draft.name.trim(), id = munId(name);
    if (!id) { setMsg({ bad: true, text: "Ilagay ang pangalan ng munisipyo." }); return; }
    const old = (maps || []).find((m) => m.id === id);
    const whole = old && draft.whole;
    if (whole && !window.confirm(`Papalitan ang BUONG mapa ng ${old.name}: ${old.count} lote ngayon, magiging ${draft.lots.length}. Mawawala sa mapa ang mga loteng wala sa file. Hindi mabubura ang mga pangalan ng may-ari. Ituloy?`)) return;
    setBusy("Sine-save ang mapa...");
    try {
      let all = draft.lots, note = "";
      if (old && !whole) { const m = mergeLots(await store.loadLots(old), draft.lots); all = m.lots; note = ` ${m.added} bagong lote ang naidagdag, ${m.replaced} ang na-update. ${all.length} lahat.`; }
      await store.saveMap(id, old?.name || name, all, old);
      setDraft(null); setBusy(""); remember(id); setMun(id);
      setMsg({ text: `Na-save ang mapa ng ${old?.name || name}.${note}` });
    } catch (e) { fail(e); }
  };
  const exportKml = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toKml(current.name, lots, byLot)], { type: "application/vnd.google-earth.kml+xml" }));
    a.download = `${current.name} lot map.kml`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  const searchAll = async () => {
    setBusy("Naghahanap sa lahat ng munisipyo...");
    try {
      const { index, info } = await store.searchData(), k = looseLot(q), t = q.trim().toUpperCase(), out = [];
      index.forEach((m) => {
        m.lots.filter((n) => looseLot(n) === k).forEach((n) => out.push({ mun: m.id, name: m.name, lot: n }));
        info.filter((d) => d.mun === m.id && `${d.owner} ${d.taxDecNo} ${d.titleNo}`.toUpperCase().includes(t)).forEach((d) => out.push({ mun: m.id, name: m.name, lot: d.lotNo, owner: d.owner }));
      });
      setAllResults(out.slice(0, 80)); setBusy("");
    } catch (e) { fail(e); }
  };

  const results = useMemo(() => (q.trim() ? searchLots(plan ? shownLots.filter((l) => planName(l) === plan) : shownLots, byLot, q) : []), [q, shownLots, byLot, plan]);
  const lot = sel === null ? null : shownLots[sel];
  const LotRow = ({ l, zoom }) => (
    <button className="lm-row" onClick={() => select(l.i, zoom)}>
      <b>{label(l)}</b>{dataOf(l).owner ? `, ${dataOf(l).owner}` : ""}
      <span className="lm-dim" style={{ display: "block" }}>{[dataOf(l).location || l.s, dataOf(l).plan, sqm(l.area)].filter(Boolean).join(", ")}</span>
    </button>
  );

  return (
    <div className="lm">
      <style>{CSS}</style>
      <div className="lm-bar">
        <h2 style={{ fontSize: 21, fontWeight: 800, marginRight: "auto" }}>Lot Map</h2>
        {isAdmin && !draft && <button className="lm-btn" onClick={() => fileRef.current.click()}>Mag-upload ng KMZ</button>}
        {current && !draft && <button className="lm-btn main" disabled={!lots.length} onClick={() => { if (canLeave()) { dirty.current = false; setSel(null); setChoices(null); setShowList(false); setQ(""); setQuick(!quick); } }}>Mabilis na input</button>}
        {store.listenRtk && !draft && <button className="lm-btn" aria-pressed={rtk} onClick={() => { if (canLeave()) { dirty.current = false; setSel(null); setChoices(null); setShowList(false); setQ(""); setQuick(false); setRtk(!rtk); } }}>RTK sa field</button>}
        {current && !draft && <button className="lm-btn" onClick={exportKml} disabled={!lots.length}>I-export (Google Earth)</button>}
        <input ref={fileRef} type="file" accept=".kmz,.kml" onChange={openFile} hidden />
      </div>

      {!draft && (
        <div className="lm-bar">
          <select className="lm-in" aria-label="Munisipyo" value={current ? mun : ""} onChange={(e) => pickMun(e.target.value)} style={{ flex: "1 1 160px" }}>
            <option value="">Piliin ang munisipyo</option>
            {(maps || []).map((m) => <option key={m.id} value={m.id}>{m.name} ({m.count.toLocaleString()} lote)</option>)}
          </select>
          <input className="lm-in" aria-label="Hanapin ang lote" value={q} onChange={(e) => { setQ(e.target.value); setAllResults(null); }} style={{ flex: "2 1 220px" }}
            onKeyDown={(e) => { if (e.key === "Enter" && results.length) select(results[0].i, true); }} placeholder="Lot no., may-ari, Tax Dec o Title no." />
          {plans.length > 1 && (
            <select className="lm-in" aria-label="Survey plan" value={plan} onChange={(e) => { if (!canLeave()) return; dirty.current = false; setSel(null); setChoices(null); setPlan(e.target.value); }}>
              <option value="">Lahat ng survey plan</option>
              {plans.map(([p, n]) => <option key={p} value={p}>{p} ({n.toLocaleString()})</option>)}
            </select>
          )}
          <button className="lm-btn" aria-pressed={labels} onClick={() => setLabels(!labels)}>Lot no. sa mapa</button>
          <button className="lm-btn" onClick={() => { setRtk(false); checkOverlap(); }} disabled={!lots.length || !!busy}>Hanapin ang overlap</button>
        </div>
      )}

      {draft && (
        <div className="lm-msg" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div style={{ flex: "1 1 260px" }}>
            <b>{draft.file}</b>: {draft.lots.length.toLocaleString()} lote. Tingnan muna sa mapa kung tama ang puwesto.
            {draft.noNumber > 0 && <div>{draft.noNumber.toLocaleString()} ang walang nabasang lot no.</div>}
            {draft.openLines > 0 && <div>{draft.openLines.toLocaleString()} linya ang hindi saradong hugis, kaya hindi isinama.</div>}
          </div>
          <label className="lm-field" style={{ flex: "1 1 180px", marginTop: 0 }}>Munisipyo
            <input className="lm-in" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} list="lm-muns" /></label>
          <datalist id="lm-muns">{(maps || []).map((m) => <option key={m.id} value={m.name} />)}</datalist>
          {(maps || []).some((m) => m.id === munId(draft.name.trim())) && (
            <fieldset style={{ flex: "1 1 100%", border: 0, padding: 0, margin: 0 }}>
              <legend className="lm-dim">May mapa na ang bayang ito. Ano ang gagawin?</legend>
              <label style={{ display: "block", padding: "8px 0", cursor: "pointer" }}><input type="radio" name="lm-how" checked={!draft.whole} onChange={() => setDraft({ ...draft, whole: false })} /> Idagdag o i-update lang ang mga lote sa file. Mananatili ang iba.</label>
              <label style={{ display: "block", padding: "8px 0", cursor: "pointer" }}><input type="radio" name="lm-how" checked={!!draft.whole} onChange={() => setDraft({ ...draft, whole: true })} /> Palitan ang buong mapa</label>
            </fieldset>
          )}
          <button className="lm-btn main" onClick={saveDraft} disabled={!!busy}>I-save ang mapa</button>
          <button className="lm-btn" onClick={() => { setDraft(null); setSel(null); }}>Huwag i-save</button>
        </div>
      )}

      {msg && <div role={msg.bad ? "alert" : "status"} className={`lm-msg ${msg.bad ? "bad" : ""}`}>{msg.text}</div>}
      {lost.length > 0 && lots.length > 0 && !draft && <div className="lm-msg">{lost.length} may datos ng may-ari na walang katapat na lote sa mapang ito: {lost.slice(0, 8).map((x) => `Lot ${x.lotNo}`).join(", ")}. Hindi sila nabura.</div>}

      <div className="lm-stage">
        <div ref={box} className="lm-map" />
        {busy && <div role="status" style={{ position: "absolute", zIndex: 6, bottom: 16, left: "50%", transform: "translateX(-50%)", background: "#fff", color: "#0c1a29", padding: "9px 16px", borderRadius: 12, fontSize: 13, fontWeight: 600 }}>{busy}</div>}
        {maps && !maps.length && !draft && !busy && !rtk && !msg?.bad && (
          <div className="lm-list" style={{ padding: 16 }}><b>Wala pang mapa.</b><p className="lm-dim" style={{ marginTop: 4 }}>{isAdmin ? "Pindutin ang \"Mag-upload ng KMZ\" at piliin ang file ng isang munisipyo." : "Hilingin sa admin na mag-upload ng KMZ."}</p></div>
        )}

        {rtk && !draft && !q.trim() && mapReady && <RtkField store={store} map={map.current} L={layers.current.L} onClose={() => setRtk(false)} />}

        {q.trim() && !draft && (
          <div className="lm-list">
            {!allResults && results.map((l) => <LotRow key={l.i} l={l} zoom />)}
            {!allResults && !results.length && <p className="lm-dim" style={{ padding: 14 }}>{current ? `Walang tugma sa ${current.name}.` : "Pumili muna ng munisipyo, o hanapin sa lahat."}</p>}
            {allResults && allResults.map((r, i) => <button key={i} className="lm-row" onClick={() => pickMun(r.mun, r.lot)}><b>{r.name}, Lot {r.lot}</b>{r.owner ? <span className="lm-dim" style={{ display: "block" }}>{r.owner}</span> : null}</button>)}
            {allResults && !allResults.length && <p className="lm-dim" style={{ padding: 14 }}>Walang tugma sa lahat ng munisipyo.</p>}
            {!allResults && <button className="lm-row" style={{ color: "#fbbf24" }} onClick={searchAll}>Hanapin sa lahat ng munisipyo</button>}
          </div>
        )}

        {choices && !q.trim() && (
          <div className="lm-win" role="dialog" aria-label="Mga loteng nagpapatong">
            <b>{choices.length} lote ang nagpapatong dito</b><p className="lm-dim">Alin ang bubuksan?</p>
            {choices.map((i) => <LotRow key={i} l={shownLots[i]} />)}
            <button className="lm-btn" style={{ marginTop: 10 }} onClick={() => setChoices(null)}>Isara</button>
          </div>
        )}

        {showList && overlaps && !q.trim() && !rtk && (
          <div className="lm-list">
            <div style={{ padding: 14, borderBottom: "1px solid rgba(255,255,255,.12)" }}>
              <b>{pairs.length.toLocaleString()} overlap{plan ? ` sa ${plan}` : ""}</b>
              {overlaps.duplicates.size > 0 && <p className="lm-dim">{overlaps.duplicates.size} dobleng lote ang itinago.</p>}
              <div className="lm-bar" style={{ marginTop: 8 }}>
                <label className="lm-dim">Pinakamaliit (sqm) <input className="lm-in" type="number" min="0" value={minSqm} onChange={(e) => setMinSqm(e.target.value)} style={{ width: 80 }} /></label>
                <button className="lm-btn" onClick={checkOverlap}>Ulitin</button>
                <button className="lm-btn" onClick={() => { setShowList(false); setOverlaps(null); }}>Isara</button>
              </div>
            </div>
            {pairs.slice(0, 200).map((p) => {
              const id = `${mun}__${p.key}`, r = reviews.find((x) => x.id === id) || {};
              return (
                <div key={p.key} style={{ borderBottom: "1px solid rgba(255,255,255,.09)", paddingBottom: 10 }}>
                  <button className="lm-row" style={{ border: 0 }} onClick={() => { if (!canLeave()) return; dirty.current = false; setSel(null); setChoices([p.a.i, p.b.i]); if (window.innerWidth <= 640) setShowList(false); const b = p.shape[0][0]; map.current.fitBounds(b.map(([x, y]) => [y, x]), { maxZoom: 19, padding: [90, 90] }); }}>
                    <b>{label(p.a)} at {label(p.b)}</b><span className="lm-dim" style={{ display: "block" }}>Patong: mga {sqm(p.area)}</span>
                  </button>
                  <select className="lm-in" aria-label={`Status ng overlap, ${label(p.a)} at ${label(p.b)}`} style={{ margin: "0 14px", borderColor: r.status === "problem" ? "#ef4444" : undefined }} value={r.status || "check"}
                    onChange={(e) => Promise.resolve(store.saveReview(id, { mun, lots: [p.a.n, p.b.n], status: e.target.value })).catch(fail)}>
                    {Object.entries(REVIEW).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              );
            })}
            {pairs.length > 200 && <p className="lm-dim" style={{ padding: 14 }}>Pinakamalaking 200 lang ang nakalista. Taasan ang sqm para umikli.</p>}
          </div>
        )}

        {quick && current && !draft && <QuickInput munName={current.name} lots={lots} dataOf={dataOf} caseStore={caseStore} onSave={saveLot} onClose={() => setQuick(false)} />}

        {lot && !choices && !quick && (
          <LotWindow key={`${mun}-${lot.i}-${draft ? "d" : ""}`} lot={lot} data={dataOf(lot)} saved={byLot.get(lot.i)} readOnly={!!draft || !current}
            cases={casesForLot(caseStore, lot.n, current?.name)} caseStore={caseStore} onOpenCase={onOpenCase} setDirty={(v) => { dirty.current = v; }}
            onClose={() => { if (canLeave()) { dirty.current = false; setSel(null); } }}
            onSave={(values) => saveLot(lot, values)}
            onNext={() => { const n = nextBlank(lots, lot, dataOf); if (n) select(n.i, true); else setSel(null); }} />
        )}
      </div>
      <p className="lm-dim">Pang-reference lang ang mapa at ang mga sukat. Ang technical description at field survey pa rin ang masusunod.</p>
    </div>
  );
}

function LotWindow({ lot, data, saved, readOnly, cases, caseStore, onOpenCase, onClose, onSave, onNext, setDirty }) {
  const start = () => ({ ...Object.fromEntries(FIELDS.map(([k]) => [k, data[k] || ""])), notes: data.notes || "", caseKey: data.caseKey || "" });
  const [f, setF] = useState(start);
  const [state, setState] = useState("");            // "" | saving | saved | error
  const touched = useRef(false);
  // Kapag may ibang nag-save habang nakabukas ito, kunin ang bago kung wala pang tina-type
  useEffect(() => { if (!touched.current) setF(start()); }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (v) => { touched.current = true; setDirty(true); setState(""); setF((p) => ({ ...p, ...v })); };
  const linked = f.caseKey && caseStore[f.caseKey] ? f.caseKey : "";
  const offer = cases.filter((c) => c.key !== linked);
  const save = async (e, next) => {
    e.preventDefault(); setState("saving");
    try {
      await onSave(Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])));
      touched.current = false; setDirty(false); setState("saved");
      if (next) onNext();
    } catch (x) { setState(x?.code === "permission-denied" ? "Hindi na-save: hindi pinapayagan ng Firestore Rules." : `Hindi na-save: ${x?.message || "may error"}`); }
  };
  return (
    <form className="lm-win" role="dialog" aria-label={label(lot)} onSubmit={(e) => save(e, false)}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
        <div style={{ flex: 1 }}>
          <h3 style={{ fontSize: 20, fontWeight: 800 }}>{label(lot)}</h3>
          <p className="lm-dim">Mga {sqm(lot.area)} ayon sa mapa{data.areaRec && Number(String(data.areaRec).replace(/,/g, "")) > 0 ? `, ${sqm(Number(String(data.areaRec).replace(/,/g, "")))} sa record` : ""}</p>
          {(data.plan || data.location) && <p className="lm-dim">{[data.plan, data.location].filter(Boolean).join(", ")}</p>}
          {lot.t && <p className="lm-dim">Nakasulat sa KMZ: {lot.t}</p>}
        </div>
        <button type="button" className="lm-btn" onClick={onClose}>Isara</button>
      </div>

      {readOnly ? <p className="lm-dim" style={{ marginTop: 10 }}>I-save muna ang mapa bago maglagay ng datos ng may-ari.</p> : (
        <>
          {linked && (
            <div className="lm-msg" style={{ marginTop: 12, borderColor: "rgba(52,211,153,.45)" }}>
              <b>{linked}</b><br />{STATUS[getCaseStatus(caseStore[linked])]}{caseStore[linked].trackerSteps?.monitoring?.approvalRemarks ? `: ${caseStore[linked].trackerSteps.monitoring.approvalRemarks}` : ""}
              <button type="button" className="lm-btn" style={{ marginTop: 8, display: "block" }} onClick={() => onOpenCase?.(linked)}>Buksan ang case</button>
            </div>
          )}
          {offer.slice(0, 4).map((c) => (
            <div key={c.key} className="lm-msg" style={{ marginTop: 12 }}>May case sa portal: <b>{c.key}</b>
              <button type="button" className="lm-btn" style={{ marginTop: 8, display: "block" }} onClick={() => set({
                caseKey: c.key, owner: c.key.replace(/\s+—\s+Lot\s+.+$/, ""), contact: c.data.contact || f.contact, titleNo: c.data.titleNo || f.titleNo,
              })}>Gamitin ang datos nito</button>
            </div>
          ))}
          {FIELDS.map(([k, name]) => <label key={k} className="lm-field">{name}<input className="lm-in" value={f[k]} onChange={(e) => set({ [k]: e.target.value })} /></label>)}
          <label className="lm-field">Notes<textarea className="lm-in" rows={2} value={f.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <button className="lm-btn main" style={{ flex: 1 }} disabled={state === "saving"}>{state === "saving" ? "Sine-save..." : "I-save"}</button>
            <button type="button" className="lm-btn" style={{ flex: 1.4 }} disabled={state === "saving"} onClick={(e) => save(e, true)} title="Pupunta sa susunod na lote na wala pang may-ari">I-save at susunod</button>
          </div>
          <p role="status" className="lm-dim" style={{ marginTop: 6, minHeight: 18, color: state && state !== "saved" && state !== "saving" ? "#fecdd3" : undefined }}>{state === "saved" ? "Na-save." : state === "saving" ? "" : state}</p>
        </>
      )}
    </form>
  );
}
