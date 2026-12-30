import React, { createContext, useContext, useMemo, useState } from "react";
import { isTitled, isUntitled } from "../../lib/lra";
import { inDenr } from "../../lib/denrMonitor";
import { whereIs, reqsOf, checkReqs, daysSince, shortDate } from "../../lib/cenro";

/* Nasaan ang papeles (CENRO o Region) at ang fill-up ng mga requirement sa CENRO. */

export const DenrContext = createContext({ caseStore: {}, onUpdate: async () => {} });

const dim = "rgba(222,234,246,0.68)";
const box = { minHeight: 42, borderRadius: 10, border: "1px solid rgba(255,255,255,0.18)", background: "#0c1a29", color: "#eaf1f8", padding: "8px 11px", fontFamily: "inherit", fontSize: 14, width: "100%", minWidth: 0, colorScheme: "dark" };
const lab = { display: "block", fontSize: 12, color: dim, minWidth: 0 };
const btn = (main) => ({ minHeight: 42, padding: "8px 16px", borderRadius: 10, fontFamily: "inherit", fontSize: 13, fontWeight: 700, cursor: "pointer", border: main ? 0 : "1px solid rgba(255,255,255,0.18)", background: main ? "#fff" : "transparent", color: main ? "#0c1a29" : "#eaf1f8" });
const today = () => new Date().toLocaleDateString("en-CA");
const QUICK = ["Deed of Sale", "Land Status", "Survey Plan"];
const ageColor = (d) => (d >= 30 ? "#fb7185" : d >= 14 ? "#fbbf24" : dim);

export function ReqState({ r }) {
  if (r.received) return <span style={{ color: "#34d399", fontWeight: 700 }}>{r.sa ? "Tapos na" : "Nakuha na"}</span>;
  if (!r.requested) return <span style={{ color: dim }}>Hindi pa nire-request</span>;
  const d = daysSince(r.requested);
  return <span style={{ color: ageColor(d), fontWeight: 700 }}>{d <= 0 ? "Ni-request ngayon" : `${d} araw nang hinihintay`}</span>;
}

function ReqEditor({ reqs, setReqs }) {
  const [add, setAdd] = useState("");
  const set = (i, v) => setReqs(reqs.map((r, k) => (k === i ? { ...r, ...v } : r)));
  const has = (n) => reqs.some((r) => r.name.trim().toLowerCase() === n.trim().toLowerCase());
  const push = (n) => { if (n.trim() && !has(n)) setReqs([...reqs, { name: n.trim(), requested: "", received: "", note: "" }]); };
  return (
    <fieldset style={{ gridColumn: "1 / -1", border: 0, minWidth: 0 }}>
      <legend style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>Mga requirement sa CENRO</legend>
      {reqs.map((r, i) => (
        <div key={i} className="cr-row">
          <div className="cr-name"><p style={{ fontSize: 14, fontWeight: 600 }}>{r.name}</p><p style={{ fontSize: 12 }}><ReqState r={r} /></p></div>
          <label style={lab}>Petsa ng request<input style={box} type="date" max={today()} value={r.requested || ""} onChange={(e) => set(i, { requested: e.target.value })} aria-label={`${r.name}: petsa ng request`} /></label>
          <label style={lab}>Petsa nang nakuha<input style={box} type="date" max={today()} value={r.received || ""} onChange={(e) => set(i, { received: e.target.value })} aria-label={`${r.name}: petsa nang nakuha`} /></label>
          <label style={lab}>Note<input style={box} value={r.note || ""} onChange={(e) => set(i, { note: e.target.value })} aria-label={`${r.name}: note`} /></label>
          <button type="button" style={{ ...btn(false), alignSelf: "end", padding: "8px 10px" }} onClick={() => setReqs(reqs.filter((_, k) => k !== i))} aria-label={`Alisin ang ${r.name}`}>Alisin</button>
        </div>
      ))}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
        <input style={{ ...box, flex: "1 1 180px", width: "auto" }} value={add} onChange={(e) => setAdd(e.target.value)} aria-label="Ibang requirement" placeholder="Iba pang requirement"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); push(add); setAdd(""); } }} />
        <button type="button" style={btn(false)} onClick={() => { push(add); setAdd(""); }}>Idagdag</button>
        {QUICK.filter((n) => !has(n)).map((n) => <button key={n} type="button" style={{ ...btn(false), color: "#dcb86f" }} onClick={() => push(n)}>+ {n}</button>)}
      </div>
    </fieldset>
  );
}

export function DenrUpdateForm({ caseKey, onSave, onDone }) {
  const { caseStore } = useContext(DenrContext);
  const data = useMemo(() => caseStore[caseKey] || {}, [caseStore, caseKey]);
  const at = useMemo(() => whereIs(data), [data]);
  const [f, setF] = useState({ level: data.trackerSteps?.submitted?.done || data.denrAt ? at.level : isTitled(data) ? "region" : "cenro", office: data.denrAt?.office || "", status: data.trackerSteps?.monitoring?.approvalRemarks || "", date: today(), note: "" });
  const [reqs, setReqs] = useState(() => reqsOf(data));
  const [sa, setSa] = useState(() => ({ requested: "", received: "", no: "", ...(data.surveyAuthority || {}) }));
  const toRegion = f.level === "cenro" && !!sa.received;
  const [err, setErr] = useState("");
  const set = (v) => setF((p) => ({ ...p, ...v }));
  const used = useMemo(() => [...new Set(Object.values(caseStore).map((d) => d?.denrAt?.office).filter(Boolean))].sort(), [caseStore]);
  const complete = f.level === "cenro" && reqs.length > 0 && reqs.every((r) => r.received);

  const submit = async (e) => {
    e.preventDefault();
    const bad = !f.date || f.date > today() ? "Ilagay ang petsa ng update, hanggang ngayong araw." : f.level === "cenro" ? checkReqs([...reqs, { name: "Survey Authority", requested: sa.requested, received: sa.received }], today()) : isUntitled(data) && !(inDenr(data) && at.level === "region") ? "Untitled ito, kaya CENRO muna. Piliin ang CENRO at ilagay ang petsa nang natapos ang Survey Authority, saka ito kusang lilipat sa Region." : "";
    setErr(bad);
    if (bad) return;
    try { await onSave(caseKey, { ...f, office: f.office.trim(), status: f.status.trim(), note: f.note.trim(), reqs, sa: { ...sa, no: sa.no.trim() } }); onDone?.(); }
    catch (x) { setErr(`Hindi na-save: ${x?.code || x?.message || "may error"}`); }
  };

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,170px),1fr))", padding: 14, margin: "2px 0 8px", borderRadius: 12, background: "rgba(0,0,0,0.22)" }}>
      <style>{`.cr-row{display:grid;gap:8px 10px;grid-template-columns:minmax(130px,1.2fr) 150px 150px minmax(90px,1fr) auto;align-items:center;padding:10px 0;border-top:1px solid rgba(255,255,255,.1)}
        .cr-wrap{container-type:inline-size} @container (max-width:720px){.cr-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.cr-name{grid-column:1/-1}}`}</style>
      <label style={lab}>Nasaan ngayon
        <select style={box} value={f.level} onChange={(e) => set({ level: e.target.value })}><option value="cenro">CENRO</option><option value="region">Region</option></select></label>
      {f.level === "cenro" && <label style={lab}>Saang CENRO
        <input style={box} value={f.office} onChange={(e) => set({ office: e.target.value })} list="cenro-used" placeholder="I-type ang pangalan" />
        <datalist id="cenro-used">{used.map((o) => <option key={o} value={o} />)}</datalist></label>}
      <label style={lab}>Status<input style={box} value={f.status} onChange={(e) => set({ status: e.target.value })} placeholder={f.level === "cenro" ? "Hal. FOR INSPECTION" : "Hal. FOR SIGNATURE"} /></label>
      <label style={lab}>Petsa ng update<input style={box} type="date" max={today()} value={f.date} onChange={(e) => set({ date: e.target.value })} /></label>
      {f.level === "cenro" && <div className="cr-wrap" style={{ gridColumn: "1 / -1" }}><ReqEditor reqs={reqs} setReqs={setReqs} /></div>}
      {f.level === "cenro" && (
        <fieldset style={{ gridColumn: "1 / -1", minWidth: 0, border: "1px solid rgba(220,184,111,0.5)", borderRadius: 12, padding: "4px 14px 14px" }}>
          <legend style={{ fontSize: 14, fontWeight: 700, padding: "0 6px", color: "#dcb86f" }}>Survey Authority</legend>
          <p style={{ fontSize: 13, color: toRegion || complete ? "#34d399" : dim, marginBottom: 8 }}>
            {toRegion ? "Pag-save mo, lilipat na ang case sa Region." : complete ? "Kumpleto na ang requirements. Survey Authority na lang ang kulang." : "Huling hakbang sa CENRO. Kapag nilagyan ng petsa nang natapos, kusang lilipat sa Region."}</p>
          <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,150px),1fr))" }}>
            <label style={lab}>Petsa ng request<input style={box} type="date" max={today()} value={sa.requested} onChange={(e) => setSa({ ...sa, requested: e.target.value })} aria-label="Survey Authority: petsa ng request" /></label>
            <label style={lab}>Petsa nang natapos<input style={box} type="date" max={today()} value={sa.received} onChange={(e) => setSa({ ...sa, received: e.target.value })} aria-label="Survey Authority: petsa nang natapos" /></label>
            <label style={lab}>Survey Authority No.<input style={box} value={sa.no} onChange={(e) => setSa({ ...sa, no: e.target.value })} /></label>
          </div>
        </fieldset>
      )}
      <label style={{ ...lab, gridColumn: "1 / -1" }}>Note (kung mayroon)<input style={box} value={f.note} onChange={(e) => set({ note: e.target.value })} /></label>
      {String(data.importedFrom || "").startsWith("gsheet") && f.level === "region" && <p style={{ gridColumn: "1 / -1", fontSize: 12, color: dim }}>Galing sa Google Sheet ang case na ito. Baguhin din ang status doon, dahil ang Sheet ang masusunod sa susunod na sync.</p>}
      <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button style={btn(true)}>{toRegion ? "I-save at ilipat sa Region" : "I-save"}</button><span role="alert" style={{ fontSize: 13, color: "#fecdd3" }}>{err}</span>
      </div>
    </form>
  );
}

/* Nasa Client Dashboard */
export function DenrStatusCard({ caseKey, data, item, onSave }) {
  const [edit, setEdit] = useState(false);
  const d = item?.daysSinceUpdate, done = item?.stage === "approved", cenro = item?.level === "cenro";
  const onProcess = !item && inDenr(data);   // nasa Region na pero "On Process" pa
  const when = (x) => (x ? x.toLocaleDateString("en-PH", { month: "long", day: "numeric", year: "numeric" }) : "Wala pang petsa");
  return (
    <div className="card" style={{ minWidth: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div>
          <h3 className="section-title">Status sa DENR</h3>
          {item ? (
            <>
              <p style={{ fontSize: 15, fontWeight: 700, marginTop: 8 }}>{cenro ? item.office || "CENRO" : `Region${item.unit ? `, ${item.unit}` : ""}`}</p>
              <p style={{ fontSize: 13, color: dim, marginTop: 4 }}>{item.remark || (done ? "APPROVED" : cenro ? "Kinukumpleto ang requirements" : "Naipasa na")}</p>
              <p style={{ fontSize: 13, color: dim }}>Huling update: {when(item.lastUpdate)}</p>
            </>
          ) : <p style={{ fontSize: 13, color: dim, marginTop: 6 }}>{onProcess ? "On Process pa, kaya hindi muna kasama sa DENR Monitoring." : "Wala pa sa CENRO o Region."}</p>}
        </div>
        {item && !done && d !== null && <p style={{ fontSize: 18, fontWeight: 800, color: d >= 60 ? "#fb7185" : d >= 30 ? "#fbbf24" : "#eaf1f8" }}>{d <= 0 ? "Na-update ngayon" : `${d} araw nang pending`}</p>}
      </div>
      {cenro && !edit && (
        <div style={{ marginTop: 10 }}>
          {[...reqsOf(data), { name: "Survey Authority", sa: true, ...(data.surveyAuthority || {}) }].map((r) => (
            <div key={r.name} style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "2px 12px", padding: "8px 0", borderTop: "1px solid rgba(255,255,255,0.09)", fontSize: 13 }}>
              <span style={{ fontWeight: 600 }}>{r.name}</span><ReqState r={r} />
              {(r.requested || r.received || r.note) && <span style={{ flexBasis: "100%", fontSize: 12, color: dim }}>{[r.requested && `Ni-request ${shortDate(r.requested)}`, r.received && `nakuha ${shortDate(r.received)}`, r.note].filter(Boolean).join(", ")}</span>}
            </div>
          ))}
        </div>
      )}
      {item && !cenro && item.sa?.received && <p style={{ fontSize: 13, marginTop: 8 }}>Survey Authority: tapos na {shortDate(item.sa.received)}{item.sa.no ? `, No. ${item.sa.no}` : ""}{item.sa.office ? `, ${item.sa.office}` : ""}</p>}
      {item?.toSubmit && <p style={{ fontSize: 13, color: "#fbbf24", marginTop: 6 }}>Hindi pa minarkahang naipasa sa Region. I-check ang "Submitted sa Region" sa Approval Tracker kapag naipasa na.</p>}
      {!done && <button className="btn-outline" aria-expanded={edit} style={{ marginTop: 12, minHeight: 42 }} onClick={() => setEdit(!edit)}>{edit ? "Isara" : cenro ? "I-fill up / i-update" : item || onProcess ? "I-update ang status" : isTitled(data) ? "Ilagay sa DENR" : "Ilagay sa CENRO"}</button>}
      {edit && <div style={{ marginTop: 10 }}><DenrUpdateForm caseKey={caseKey} onSave={onSave} onDone={() => setEdit(false)} /></div>}
    </div>
  );
}
