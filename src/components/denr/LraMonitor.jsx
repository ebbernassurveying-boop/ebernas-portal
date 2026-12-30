import React, { useMemo, useState } from "react";
import { blankLra, checkLra, inLra, isTitled, lraItem } from "../../lib/lra";
import { shortDate } from "../../lib/cenro";

/* LRA MONITORING: mga planong ipinasa sa LRA. Hiwalay sa listahan ng DENR. */
const dim = "rgba(222,234,246,0.7)", line = "1px solid rgba(255,255,255,0.12)";
const box = { minHeight: 42, borderRadius: 10, border: "1px solid rgba(255,255,255,0.18)", background: "#0c1a29", color: "#eaf1f8", padding: "8px 11px", fontFamily: "inherit", fontSize: 14, width: "100%", minWidth: 0, colorScheme: "dark" };
const lab = { display: "block", fontSize: 12, color: dim, minWidth: 0 };
const btn = (main) => ({ minHeight: 42, padding: "8px 16px", borderRadius: 10, fontFamily: "inherit", fontSize: 13, fontWeight: 700, cursor: "pointer", border: main ? 0 : "1px solid rgba(255,255,255,0.18)", background: main ? "#fff" : "transparent", color: main ? "#0c1a29" : "#eaf1f8" });
const today = () => new Date().toLocaleDateString("en-CA");

export function LraForm({ data, onSave, onRemove, onDone }) {
  const [f, setF] = useState(() => ({ ...blankLra(today()), ...(data?.lra || {}), date: today(), note: "" }));
  const [err, setErr] = useState("");
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const run = async (fn) => { try { await fn(); onDone(); } catch (x) { setErr(`Hindi na-save: ${x?.code || x?.message || "may error"}`); } };
  const submit = (e) => { e.preventDefault(); const bad = checkLra(f, today()); setErr(bad); if (!bad) run(() => onSave(f)); };
  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,170px),1fr))", padding: 14, margin: "6px 0 8px", borderRadius: 12, background: "rgba(0,0,0,0.22)" }}>
      <label style={lab}>Petsa ng pasa sa LRA<input style={box} type="date" max={today()} value={f.filed} onChange={set("filed")} /></label>
      <label style={lab}>Reference / Transaction No.<input style={box} value={f.refNo} onChange={set("refNo")} /></label>
      <label style={lab}>LRA office<input style={box} value={f.office} onChange={set("office")} placeholder="I-type kung saan" /></label>
      <label style={lab}>Status<input style={box} value={f.approvedOn ? "APPROVED" : f.status} disabled={!!f.approvedOn} onChange={set("status")} placeholder="Hal. FOR COMPLIANCE" list="lra-status" /></label>
      <datalist id="lra-status">{["FOR VERIFICATION", "FOR COMPLIANCE", "RESUBMITTED", "FOR APPROVAL"].map((x) => <option key={x} value={x} />)}</datalist>
      <label style={lab}>Petsa ng update<input style={box} type="date" max={today()} value={f.date} onChange={set("date")} /></label>
      <label style={lab}>Deadline ng compliance (kung mayroon)<input style={box} type="date" value={f.deadline} onChange={set("deadline")} /></label>
      <label style={lab}>Petsa ng approval (kung approved na)<input style={box} type="date" max={today()} value={f.approvedOn} onChange={set("approvedOn")} /></label>
      <label style={{ ...lab, gridColumn: "1 / -1" }}>Note (kung mayroon)<input style={box} value={f.note} onChange={set("note")} /></label>
      <div style={{ gridColumn: "1 / -1", display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <button style={btn(true)}>I-save</button><button type="button" style={btn(false)} onClick={onDone}>Kanselahin</button>
        {inLra(data) && <button type="button" style={{ ...btn(false), marginLeft: "auto" }} onClick={() => window.confirm("Alisin ang case na ito sa LRA Monitoring? Mabubura ang history nito sa LRA, pero hindi ang case.") && run(onRemove)}>Alisin sa LRA</button>}
        <span role="alert" style={{ flexBasis: "100%", fontSize: 13, color: "#fecdd3" }}>{err}</span></div>
    </form>
  );
}

const pending = (n) => (n <= 0 ? "Na-update ngayon" : `${n} araw nang pending`);
const due = (n) => (n < 0 ? `Lagpas na sa deadline nang ${-n} araw` : n === 0 ? "Deadline ngayong araw" : `Deadline sa ${n} araw`);
const color = (it) => (it.stage === "approved" ? "#34d399" : it.left !== null && it.left < 0 ? "#fb7185" : it.stage === "action" ? "#fbbf24" : it.stale ? "#a78bfa" : "#60a5fa");

function Row({ it, data, onOpen, onSave, onRemove }) {
  const [edit, setEdit] = useState(false);
  return (
    <div style={{ borderTop: line, padding: "12px 0" }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 18px", borderLeft: `3px solid ${color(it)}`, paddingLeft: 12 }}>
        <div style={{ flex: "1 1 240px", minWidth: 0 }}>
          <p style={{ fontSize: 14, fontWeight: 700, overflowWrap: "anywhere" }}>{it.name}{it.lot && <span style={{ color: dim }}>, Lot {it.lot}</span>}</p>
          <p style={{ fontSize: 13, color: dim }}>{[it.refNo ? `Ref. No. ${it.refNo}` : "Walang Ref. No.", it.office, it.location].filter(Boolean).join(", ")}</p></div>
        <div style={{ flex: "0 1 auto" }}>
          <p style={{ fontSize: 13, fontWeight: 700 }}>{it.stage === "approved" ? `Approved ${shortDate(it.approvedOn)}` : it.status || "Naipasa na"}</p>
          {it.stage !== "approved" && <p style={{ fontSize: 14, fontWeight: 800, color: it.days >= 60 ? "#fb7185" : it.days >= 30 ? "#fbbf24" : "#eaf1f8" }}>{pending(it.days)}</p>}
          {it.stage !== "approved" && it.left !== null && <p style={{ fontSize: 13, fontWeight: 700, color: it.left <= 7 ? "#fb7185" : "#fbbf24" }}>{due(it.left)}</p>}
          <p style={{ fontSize: 12, color: dim }}>Ipinasa {shortDate(it.filed)}{it.stage !== "approved" && `, huling update ${shortDate(it.updated)}`}</p></div>
      </div>
      <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <button style={btn(false)} aria-expanded={edit} onClick={() => setEdit(!edit)}>{edit ? "Isara" : "I-update"}</button>
        <button style={btn(false)} onClick={() => onOpen(it.key)}>Buksan ang case</button></div>
      {edit && <LraForm data={data} onSave={onSave} onRemove={onRemove} onDone={() => setEdit(false)} />}
    </div>);
}

const GROUPS = [["action", "Kailangan ng aksyon", "#fbbf24"], ["stale", "Walang galaw 30+ araw", "#a78bfa"], ["waiting", "Naghihintay sa LRA", "#60a5fa"], ["approved", "Approved na", "#34d399"]];

export default function LraMonitorPage({ summary, caseStore, onOpenCase, onUpdate, onRemove }) {
  const [q, setQ] = useState(""), [adding, setAdding] = useState(false), [find, setFind] = useState(""), [pick, setPick] = useState("");
  const has = (s) => { const w = s.toLowerCase().split(/\s+/).filter(Boolean); return (...t) => { const h = t.join(" ").toLowerCase(); return w.every((x) => h.includes(x)); }; };
  const hit = has(q);
  const found = useMemo(() => (find.trim() ? Object.keys(caseStore).filter((k) => k.trim() && !inLra(caseStore[k]) && isTitled(caseStore[k]) && has(find)(k, caseStore[k]?.lotNo || "")).slice(0, 12) : []), [find, caseStore]);
  const done = () => { setAdding(false); setFind(""); setPick(""); };
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
        <h1 style={{ fontSize: 24, fontWeight: 800, flex: "1 1 200px" }}>LRA Monitoring</h1>
        <input style={{ ...box, flex: "1 1 220px", width: "auto", maxWidth: 340 }} type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Hanapin sa LRA Monitoring" placeholder="Pangalan, lot, Ref. No., status" />
        <button style={btn(true)} aria-expanded={adding} onClick={() => (adding ? done() : setAdding(true))}>{adding ? "Isara" : "Magdagdag ng case"}</button></div>
      {adding && <div className="card">
        {!pick ? <><label style={{ ...lab, fontSize: 14, color: "#eaf1f8" }}>Aling titled na case ang ipinasa sa LRA?<input autoFocus style={{ ...box, marginTop: 6 }} value={find} onChange={(e) => setFind(e.target.value)} placeholder="Pangalan ng client o lot no." /></label>
          {found.map((k) => <button key={k} style={{ ...btn(false), display: "block", width: "100%", textAlign: "left", marginTop: 6 }} onClick={() => setPick(k)}>{k}</button>)}
          {find.trim() && !found.length && <p style={{ fontSize: 13, color: dim, marginTop: 8 }}>Walang nakitang titled na case, o nasa LRA na. Kung untitled (Tax Declaration), sa DENR ito ipinapasa.</p>}</>
          : <><p style={{ fontSize: 15, fontWeight: 700 }}>{pick}</p><LraForm data={caseStore[pick]} onSave={(f) => onUpdate(pick, f)} onDone={done} /></>}
      </div>}
      <div className="card" style={{ minWidth: 0 }}>
        {!summary.total ? <p style={{ fontSize: 14, color: dim }}>Wala pang case sa LRA. Pindutin ang Magdagdag ng case para simulan.</p> : GROUPS.map(([id, name, c]) => {
          const rows = summary[id].filter((x) => hit(x.name, x.lot, x.refNo, x.office, x.status, x.location));
          return (
            <details key={`${id}${!!q}`} open={(id !== "approved" || !!q) && rows.length > 0} style={{ marginBottom: 10 }}>
              <summary style={{ cursor: "pointer", fontSize: 14, fontWeight: 800, color: rows.length ? c : dim, padding: "10px 0" }}>{name} ({rows.length})</summary>
              {rows.slice(0, 100).map((it) => <Row key={it.key} it={it} data={caseStore[it.key]} onOpen={onOpenCase} onSave={(f) => onUpdate(it.key, f)} onRemove={() => onRemove(it.key)} />)}
              {rows.length > 100 && <p style={{ fontSize: 13, color: dim }}>at {rows.length - 100} pa. Gamitin ang search.</p>}
            </details>);
        })}
      </div>
    </div>
  );
}

/* Titled na hindi pa naipapasa: LRA o DENR? */
export function SubmittalChoice({ caseKey, data, onLra, denrForm }) {
  const [to, setTo] = useState("");
  return (
    <div className="card" style={{ minWidth: 0 }}>
      <h3 className="section-title">Submittal: saan ipapasa ang plano?</h3>
      <p style={{ fontSize: 13, color: dim, margin: "6px 0 10px" }}>Titled property ito, kaya puwede sa LRA o sa DENR.</p>
      <div style={{ display: "flex", gap: 8 }}>
        {[["lra", "LRA"], ["denr", "DENR"]].map(([id, n]) => <button key={id} style={{ ...btn(to === id), flex: 1, minHeight: 48, fontSize: 15 }} aria-pressed={to === id} onClick={() => setTo(to === id ? "" : id)}>{n}</button>)}</div>
      {to === "lra" && <LraForm data={data} onSave={(f) => onLra(caseKey, f)} onDone={() => setTo("")} />}
      {to === "denr" && denrForm(() => setTo(""))}
    </div>);
}

/* Nasa Client Dashboard */
export function LraCard({ caseKey, data, onUpdate, onRemove }) {
  const [edit, setEdit] = useState(false);
  const it = lraItem(caseKey, data, today());
  return (
    <div className="card" style={{ minWidth: 0 }}>
      <h3 className="section-title">Status sa LRA</h3>
      {it ? <><p style={{ fontSize: 15, fontWeight: 700, marginTop: 8, color: color(it) }}>{it.stage === "approved" ? `Approved ${shortDate(it.approvedOn)}` : `${it.status || "Naipasa na"}, ${pending(it.days)}`}</p>
        <p style={{ fontSize: 13, color: dim }}>Ipinasa {shortDate(it.filed)}{it.refNo && `, Ref. No. ${it.refNo}`}{it.office && `, ${it.office}`}</p>
        {(data.lra.log || []).slice(-5).reverse().map((e, i) => <p key={i} style={{ fontSize: 13, borderTop: line, padding: "6px 0", marginTop: i ? 0 : 8 }}><span style={{ color: dim }}>{shortDate(e.date)}:</span> {e.note}</p>)}</>
        : <p style={{ fontSize: 13, color: dim, marginTop: 6 }}>Hindi ipinasa sa LRA.</p>}
      <button className="btn-outline" style={{ minHeight: 42, marginTop: 10 }} aria-expanded={edit} onClick={() => setEdit(!edit)}>{edit ? "Isara" : it ? "I-update" : "Ilagay sa LRA"}</button>
      {edit && <LraForm data={data} onSave={(f) => onUpdate(caseKey, f)} onRemove={() => onRemove(caseKey)} onDone={() => setEdit(false)} />}
    </div>);
}
