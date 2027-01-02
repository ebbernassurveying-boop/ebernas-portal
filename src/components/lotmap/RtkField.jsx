import React, { useEffect, useMemo, useState } from "react";
import { readJob, jobCsv, ago } from "../../lib/rtkJobs";

/* RTK SA FIELD: mga nasukat gamit ang Reygun RTK. Kusang nag-a-update. Pagbasa lang.
   Hiwalay sa mga mapa ng munisipyo, kaya walang nababago sa Lot Map. */
export default function RtkField({ store, map, L, onClose }) {
  const [jobs, setJobs] = useState(null), [err, setErr] = useState(""), [id, setId] = useState(""), [, tick] = useState(0);
  useEffect(() => store.listenRtk((l) => { setJobs(l); setErr(""); }, (e) => { setJobs((j) => j || []); setErr(e?.code === "permission-denied" ? "Hindi pa pinapayagan ng Firestore Rules ang rtkJobs." : "Hindi makuha ang nasukat. Tingnan ang internet."); }), [store]);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t); }, []);
  const raw = (jobs || []).find((j) => j.id === id), data = raw?.data, job = useMemo(() => (data ? readJob(data) : null), [data]);

  useEffect(() => {
    if (!map || !L || !job) return undefined;
    const g = L.layerGroup().addTo(map), tag = (t) => { const s = document.createElement("span"); s.textContent = t; return s; };
    job.lots.forEach((l) => { if (l.P.every((p) => p.a)) L.polygon(l.P.map((p) => p.a), { color: "#7CE0FF", weight: 3, fillOpacity: 0.1, interactive: false }).addTo(g).bindTooltip(tag(l.n), { permanent: true, direction: "center", className: "lm-tag" }); });
    job.pts.forEach((p) => { if (p.a) L.circleMarker(p.a, { radius: 6, color: "#fff", weight: 2, fillColor: p.g ? "#8b5cf6" : p.q === 4 ? "#16a34a" : "#f59e0b", fillOpacity: 1 }).addTo(g).bindTooltip(tag(p.n), { permanent: job.pts.length <= 150, direction: "top", className: "lm-tag" }); });
    return () => g.remove();
  }, [map, L, job]);

  const fit = (j) => { const b = [...j.pts, ...j.lots.flatMap((l) => l.P)].map((p) => p.a).filter(Boolean); if (b.length) map.fitBounds(b, { padding: [50, 50], maxZoom: 20 }); };
  const open = (j) => { setId(j.id); const d = readJob(j.data); if (d) fit(d); };
  const save = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + jobCsv(job)], { type: "text/csv" })); a.download = `RTK ${raw.job}.csv`.replace(/[\\/:*?"<>|]+/g, "-"); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };

  return (
    <div className="lm-list" role="region" aria-label="RTK sa field">
      <div style={{ padding: 14, borderBottom: "1px solid rgba(255,255,255,.12)" }}>
        <div className="lm-bar" style={{ justifyContent: "space-between" }}><b>{raw ? raw.job : "RTK sa field"}</b><button className="lm-btn" onClick={raw ? () => setId("") : onClose}>{raw ? "Bumalik" : "Isara"}</button></div>
        {raw && <p className="lm-dim">{[raw.who, raw.by].filter(Boolean).join(", ")}<br />{raw.count} point, {ago(raw.at)}</p>}
      </div>
      {err && <p role="alert" className="lm-dim" style={{ padding: 14 }}>{err}</p>}
      {!err && jobs === null && <p className="lm-dim" style={{ padding: 14 }}>Kinukuha...</p>}
      {!err && jobs && !jobs.length && <p className="lm-dim" style={{ padding: 14 }}>Wala pang naipapadala. Sa Reygun RTK, buksan ang Map at i-on ang "Send automatically".</p>}
      {!raw && (jobs || []).map((j) => <button key={j.id} className="lm-row" onClick={() => open(j)}><b>{j.job}</b><span className="lm-dim" style={{ display: "block" }}>{[j.who || j.by, `${j.count} point`, ago(j.at)].join(", ")}</span></button>)}
      {raw && !job && <p role="alert" className="lm-dim" style={{ padding: 14 }}>Hindi mabasa ang laman nito. I-update ang Reygun RTK sa CP.</p>}
      {raw && job && <>
        {job.sys === "LOCAL" && <p className="lm-dim" style={{ padding: "10px 14px 0" }}>Local ang N/E nito, hindi PTM.</p>}
        <div className="lm-bar" style={{ padding: "10px 14px" }}><button className="lm-btn" onClick={() => fit(job)}>Ipakita lahat</button><button className="lm-btn" onClick={save}>I-export ang CSV</button></div>
        {job.pts.map((p) => <button key={p.n} className="lm-row" disabled={!p.a} onClick={() => map.setView(p.a, 20)}><b>{p.n}{p.c ? `, ${p.c}` : ""}</b><span className="lm-dim" style={{ display: "block" }}>N {p.N.toFixed(3)}, E {p.E.toFixed(3)}{p.g ? ", in-encode" : p.q === 4 ? ", Fix" : ", HINDI Fix"}</span></button>)}
      </>}
    </div>
  );
}
