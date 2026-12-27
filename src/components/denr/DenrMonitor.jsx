import React, { useEffect, useMemo, useState } from "react";
import { DenrUpdateForm } from "./DenrOffice";

/* ──────────────────────────────────────────────────────────────────────────
   DENR MONITORING
   • DenrPanel       — naka-grupong listahan: "X araw walang galaw" sa kanan
                       (compact sa Overview, buo sa sariling page)
   • DenrMonitorPage — buong page na may search
   • DenrAlert       — pop-up pagbukas ng portal kung may dapat aksyunan

   Ang laman ay galing sa buildDenrSummary() (src/lib/denrMonitor.js).
   ────────────────────────────────────────────────────────────────────────── */

const C = {
  text: "#eaf1f8",
  dim: "rgba(222,234,246,0.6)",
  faint: "rgba(222,234,246,0.4)",
  line: "rgba(255,255,255,0.09)",
  surface: "rgba(255,255,255,0.035)",
  green: "#34d399",
  amber: "#fbbf24",
  rose: "#fb7185",
  blue: "#60a5fa",
  violet: "#a78bfa",
};

const SECTIONS = [
  { id: "action",     label: "Kailangan ng aksyon",  hint: "Pending · For Compliance · ibinalik", color: C.amber,  open: true },
  { id: "stale",      label: "Walang galaw 30+ araw", hint: "i-follow up sa DENR",           color: C.violet, open: true },
  { id: "inProgress", label: "Naghihintay sa DENR",  hint: "may galaw sa loob ng 30 araw",        color: C.blue,   open: false },
  { id: "recent",     label: "Bagong approved",      hint: "nitong 30 araw",                      color: C.green,  open: false },
  { id: "older",      label: "Approved — mas luma",  hint: "",                                    color: C.faint,  open: false },
];

const listFor = (summary, id) => ({
  action: summary.action,
  stale: summary.stale,
  inProgress: summary.inProgress,
  recent: summary.recentApproved,
  older: summary.olderApproved,
}[id] || []);

const fmt = (d) => (d ? d.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }) : "—");

const ageColor = (n) => (n === null || n === undefined ? C.faint : n >= 60 ? C.rose : n >= 30 ? C.amber : n >= 14 ? C.text : C.dim);
const unchangedText = (n) =>
  n === null || n === undefined ? "Walang petsa ng update" : n <= 0 ? "Na-update ngayon" : `${n} araw nang pending`;

const accentOf = (it) =>
  it.stage === "approved" ? C.green : it.overdue ? C.rose : it.stage === "action" ? C.amber : it.stale ? C.violet : C.blue;

function resubmitText(it) {
  const d = it.daysToResubmit;
  if (d === null) return "";
  if (d < 0) return `re-submit lagpas na nang ${-d} araw`;
  if (d === 0) return "re-submit ngayong araw";
  return `re-submit sa ${d} araw (${fmt(it.resubmitOn)})`;
}

const CSS = `
  .dm-card { background:${C.surface}; border:1px solid ${C.line}; border-radius:20px; padding:18px 20px; color:${C.text}; }
  .dm-row { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:4px 18px; align-items:center; width:100%;
    text-align:left; cursor:pointer; font-family:inherit; color:${C.text}; background:rgba(0,0,0,0.16);
    border:1px solid ${C.line}; border-radius:12px; padding:11px 16px; transition:background .15s; }
  .dm-row:hover { background:rgba(255,255,255,0.05); }
  .dm-right { text-align:right; display:flex; flex-direction:column; align-items:flex-end; gap:2px; }
  .dm-one { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
  .dm-sec { display:flex; align-items:baseline; gap:8px; width:100%; background:none; border:none; cursor:pointer;
    font-family:inherit; text-align:left; padding:10px 0 8px; border-bottom:1px solid ${C.line}; }
  .dm-btn { font-family:inherit; font-size:12px; font-weight:700; border-radius:10px; padding:8px 14px; cursor:pointer; }
  .dm-row:focus-visible, .dm-sec:focus-visible, .dm-btn:focus-visible { outline:2px solid ${C.green}; outline-offset:2px; }
  @media (max-width:560px) {
    .dm-row { grid-template-columns:1fr; padding:11px 13px; }
    .dm-right { text-align:left; align-items:flex-start; flex-direction:row; flex-wrap:wrap; gap:2px 10px; }
    .dm-card { padding:16px 14px; }
    .dm-hint { display:none; }
  }
`;

// ── ISANG HANAY ─────────────────────────────────────────────────────────────
function Row({ it, onOpen, onUpdate }) {
  const [edit, setEdit] = useState(false);
  const sub = it.reason
    ? <span style={{ color: C.amber }}>❓ {it.reason}</span>
    : [it.transId && `Trans ID ${it.transId}`, it.location].filter(Boolean).join(" · ") || "Walang Trans ID";
  const status = it.remark || (it.stage === "action" ? "May kulang" : "Naipasa na");
  const spot = it.level === "cenro" ? (it.office || "CENRO") : `Region${it.unit ? `, ${it.unit}` : ""}`;
  const statusLine = `${status}, ${spot}`;
  return (
    <div>
    <button className="dm-row" onClick={() => onOpen(it.key)} style={{ borderLeft: `3px solid ${accentOf(it)}` }}>
      <div style={{ minWidth: 0 }}>
        <p className="dm-one" style={{ fontSize: 14, fontWeight: 700 }}>
          {it.name}{it.lot && <span style={{ color: C.dim, fontWeight: 600 }}> · Lot {it.lot}</span>}
        </p>
        <p className="dm-one" style={{ fontSize: 12, color: C.faint, marginTop: 2 }}>{sub}</p>
        {it.toSubmit && <p style={{ fontSize: 12, color: C.amber, marginTop: 3 }}>Tapos na ang Survey Authority, ipapasa pa sa Region</p>}
        {it.reqs && <p style={{ fontSize: 12, color: C.dim, marginTop: 3 }}>
          <b style={{ color: it.reqs.done === it.reqs.total ? C.green : C.text }}>{it.reqs.done} sa {it.reqs.total}</b> requirements nakuha na
          {it.reqs.waiting.length > 0 && <>. Hinihintay: {it.reqs.waiting.slice(0, 2).map((w) => `${w.name} (${w.days} araw)`).join(", ")}{it.reqs.waiting.length > 2 ? ` at ${it.reqs.waiting.length - 2} pa` : ""}</>}
        </p>}
      </div>
      <div className="dm-right">
        <span className="dm-one" title={statusLine} style={{ fontSize: 11, color: C.dim, maxWidth: 360 }}>
          <span style={{ fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", fontSize: 10.5 }}>{status}</span>
          <span> · 📍 {spot}</span>
        </span>
        {it.stage === "approved" ? (
          <span style={{ fontSize: 12.5, fontWeight: 700, color: C.green }}>✅ Approved {fmt(it.approvedOn)}</span>
        ) : (
          <>
            <span style={{ fontSize: 13, fontWeight: 800, color: ageColor(it.daysSinceUpdate) }}>{unchangedText(it.daysSinceUpdate)}</span>
            <span style={{ fontSize: 12, color: C.dim }}>Huling update: {fmt(it.lastUpdate)}</span>
          </>
        )}
        {it.stage === "action" && it.resubmitOn && (it.overdue || it.dueSoon) && (
          <span style={{ fontSize: 11, fontWeight: 700, color: it.overdue ? C.rose : C.amber }}>🔄 {resubmitText(it)}</span>
        )}
      </div>
    </button>
    {onUpdate && it.stage !== "approved" && (
      <button className="dm-btn" aria-expanded={edit} onClick={() => setEdit(!edit)} style={{ background: "none", border: "none", color: C.blue, padding: "6px 4px", minHeight: 32 }}>
        {edit ? "Isara" : it.level === "cenro" ? "I-fill up / i-update" : "I-update ang status"}
      </button>
    )}
    {edit && <DenrUpdateForm caseKey={it.key} onDone={() => setEdit(false)} onSave={onUpdate} />}
    </div>
  );
}

// ── GOOGLE SHEET SYNC: maliit na linya ng status ─────────────────────────────
function SyncLine({ sync }) {
  if (!sync) return null;
  const { info = {}, running, onSync } = sync;
  const notSetup = info.error === "not-configured";
  const when = info.lastRunAt
    ? new Date(info.lastRunAt).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
  let text;
  let color = C.faint;
  if (running) text = "📗 Kinukuha ang Google Sheet…";
  else if (notSetup) text = "📗 Google Sheet sync: hindi pa naka-setup";
  else if (info.error) { text = `⚠️ Hindi na-sync ang Google Sheet: ${info.error}`; color = C.rose; }
  else if (when) {
    const n = (info.updated || 0) + (info.added || 0);
    text = `📗 Google Sheet · huling sync ${when} · ` +
      (n ? `${info.updated || 0} na-update, ${info.added || 0} bago` : "walang nagbago");
  } else text = "📗 Google Sheet · hindi pa nagsi-sync";
  return (
    <p style={{ fontSize: 11, color, marginTop: 2, display: "flex", flexWrap: "wrap", gap: "2px 10px", alignItems: "center" }}>
      <span>{text}</span>
      {!running && !info.error && info.unsureCount > 0 && (
        <span title={(info.unsure || []).join("\n")} style={{ color: C.amber, cursor: "help" }}>
          ⚠️ {info.unsureCount} hindi sigurado kung alin sa portal (hindi ginalaw)
        </span>
      )}
      {onSync && !running && !notSetup && (
        <button onClick={onSync} className="dm-btn"
          style={{ background: "none", border: "none", color: C.green, padding: 0, fontSize: 11 }}>
          🔄 I-sync ngayon
        </button>
      )}
    </p>
  );
}

// ── PANEL (Overview + buong page) ───────────────────────────────────────────
export function DenrPanel({ summary, onOpenCase, onOpenAll, compact = false, query = "", sync, onUpdate }) {
  const [level, setLevel] = useState("");          // "" | "cenro" | "region"
  const [office, setOffice] = useState("");
  const [open, setOpen] = useState(() => Object.fromEntries(SECTIONS.map((s) => [s.id, s.open])));
  const [limits, setLimits] = useState({});
  const needle = query.trim().toLowerCase();

  const lists = useMemo(() => {
    const out = {};
    SECTIONS.forEach((s) => {
      const all = listFor(summary, s.id).filter((it) => (!level || it.level === level) && (level !== "cenro" || !office || (it.office || "?") === office));
      out[s.id] = !needle ? all : all.filter((it) =>
        [it.name, it.lot, it.transId, it.location, it.remark, it.reason, it.unit, it.agent, it.office].join(" ").toLowerCase().includes(needle));
    });
    return out;
  }, [summary, needle, level, office]);
  const open_ = useMemo(() => [...summary.action, ...summary.waiting], [summary]);
  const count = (l) => open_.filter((x) => x.level === l).length;
  const offices = useMemo(() => {
    const m = new Map();
    open_.filter((x) => x.level === "cenro").forEach((x) => m.set(x.office || "?", (m.get(x.office || "?") || 0) + 1));
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [open_]);

  const perSection = compact ? 5 : 50;

  return (
    <div className="dm-card">
      <style>{CSS}</style>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <div>
          <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.12em", color: C.amber, textTransform: "uppercase" }}>
            🏛️ DENR Approval
          </p>
          <p style={{ fontSize: 13, color: C.text, marginTop: 4 }}>
            <b style={{ color: C.amber }}>{summary.action.length}</b> kailangan ng aksyon ·{" "}
            <b style={{ color: C.violet }}>{summary.stale.length}</b> walang galaw 30+ araw ·{" "}
            <b style={{ color: C.blue }}>{summary.inProgress.length}</b> naghihintay
          </p>
          <p style={{ fontSize: 11, color: C.faint, marginTop: 2 }}>
            {summary.total} na case sa DENR, kasama ang approved na
          </p>
          <SyncLine sync={sync} />
        </div>
        {compact && onOpenAll && (
          <button className="dm-btn" onClick={onOpenAll} style={{ background: "#fff", color: "#0c1a29", border: "none" }}>
            Buksan ang DENR Monitoring
          </button>
        )}
      </div>

      {summary.overdue > 0 && (
        <p style={{ marginTop: 14, padding: "9px 12px", borderLeft: `3px solid ${C.rose}`, background: "rgba(251,113,133,0.08)",
          borderRadius: 6, fontSize: 12.5, color: C.text }}>
          🔴 {summary.overdue} ang lagpas na sa re-submit date — unahin ang mga ito.
        </p>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 14 }}>
        {[["", `Lahat (${open_.length})`], ["cenro", `CENRO (${count("cenro")})`], ["region", `Region (${count("region")})`]].map(([id, text]) => (
          <button key={id} className="dm-btn" aria-pressed={level === id} onClick={() => { setLevel(id); setOffice(""); }}
            style={{ minHeight: 36, border: `1px solid ${C.line}`, background: level === id ? "#fff" : "transparent", color: level === id ? "#0c1a29" : C.text }}>{text}</button>
        ))}
        {level === "cenro" && offices.length > 0 && (
          <select aria-label="Aling CENRO" value={office} onChange={(e) => setOffice(e.target.value)}
            style={{ minHeight: 36, borderRadius: 10, border: `1px solid ${C.line}`, background: "#14273a", color: C.text, padding: "0 10px", fontFamily: "inherit", fontSize: 12 }}>
            <option value="">Lahat ng CENRO</option>
            {offices.map(([o, n]) => <option key={o} value={o}>{o === "?" ? "Walang nakalagay na CENRO" : o} ({n})</option>)}
          </select>
        )}
      </div>

      <div style={{ marginTop: 8 }}>
        {SECTIONS.map((s) => {
          const rows = lists[s.id];
          const isOpen = needle ? rows.length > 0 : open[s.id];
          const lim = limits[s.id] || perSection;
          return (
            <div key={s.id}>
              <button className="dm-sec" aria-expanded={isOpen}
                onClick={() => setOpen((o) => ({ ...o, [s.id]: !isOpen }))}>
                <span style={{ fontSize: 10, color: C.faint, width: 10 }}>{isOpen ? "▾" : "▸"}</span>
                <span style={{ fontSize: 13, fontWeight: 800, color: rows.length ? s.color : C.faint }}>
                  {s.label} ({rows.length})
                </span>
                {s.hint && <span className="dm-hint" style={{ fontSize: 11, color: C.faint }}>{s.hint}</span>}
              </button>
              {isOpen && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "10px 0 6px" }}>
                  {rows.length === 0 && (
                    <p style={{ fontSize: 12, color: C.faint, padding: "4px 18px" }}>
                      {s.id === "action" ? "Walang kailangang aksyunan ngayon. 🎉" : "Wala."}
                    </p>
                  )}
                  {rows.slice(0, lim).map((it) => <Row key={it.key} it={it} onOpen={onOpenCase} onUpdate={compact ? null : onUpdate} />)}
                  {rows.length > lim && (compact && onOpenAll ? (
                    <button className="dm-btn" onClick={onOpenAll}
                      style={{ alignSelf: "flex-start", background: "transparent", color: C.green, border: "none", padding: "4px 18px" }}>
                      +{rows.length - lim} pa — tingnan lahat →
                    </button>
                  ) : (
                    <button className="dm-btn" onClick={() => setLimits((l) => ({ ...l, [s.id]: lim + 50 }))}
                      style={{ background: "transparent", color: C.text, border: `1px solid ${C.line}` }}>
                      Ipakita pa ({rows.length - lim} natitira)
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── BUONG PAGE ───────────────────────────────────────────────────────────────
export function DenrMonitorPage({ summary, onOpenCase, sync, onUpdate }) {
  const [q, setQ] = useState("");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
        <div>
          <p style={{ fontSize: 10, letterSpacing: "0.28em", textTransform: "uppercase", color: C.green, fontWeight: 600 }}>CENRO at Region</p>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: C.text, marginTop: 4 }}>🏛️ DENR Monitoring</h1>
          <p style={{ fontSize: 13, color: C.dim, marginTop: 4 }}>Pindutin ang isang kaso para buksan ang Approval Tracker nito.</p>
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Hanapin: pangalan, lot, Trans ID, status…"
          aria-label="Hanapin sa DENR Monitoring"
          style={{ flex: "1 1 240px", maxWidth: 340, background: "rgba(255,255,255,0.05)", border: `1px solid ${C.line}`,
            borderRadius: 12, padding: "10px 12px", fontSize: 13, color: C.text, fontFamily: "inherit", outline: "none" }} />
      </div>
      <DenrPanel summary={summary} onOpenCase={onOpenCase} query={q} sync={sync} onUpdate={onUpdate} />
    </div>
  );
}

// ── POP-UP ───────────────────────────────────────────────────────────────────
export function DenrAlert({ summary, onOpenPage, onOpenCase, onClose }) {
  const [snooze, setSnooze] = useState(false);
  const top = [...summary.action, ...summary.stale].slice(0, 5); // aksyon muna, tapos walang galaw
  const more = summary.action.length + summary.stale.length - top.length;
  const close = () => onClose(snooze);

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(snooze); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [snooze, onClose]);

  return (
    <div onClick={close} style={{ position: "fixed", inset: 0, zIndex: 300, background: "rgba(0,0,0,0.6)",
      display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <style>{CSS}</style>
      <div role="dialog" aria-modal="true" aria-labelledby="dm-alert-title" onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 620, maxHeight: "90vh", overflowY: "auto", background: "#14273a",
          border: `1px solid ${C.line}`, borderRadius: 22, padding: 22, color: C.text, boxShadow: "0 24px 64px rgba(0,0,0,0.5)" }}>
        <p style={{ fontSize: 10, letterSpacing: "0.28em", textTransform: "uppercase", color: C.green, fontWeight: 600 }}>
          {new Date().toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric" })}
        </p>
        <h2 id="dm-alert-title" style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>🏛️ DENR Monitoring</h2>
        <p style={{ fontSize: 13.5, marginTop: 8 }}>
          {summary.action.length > 0 && <><b style={{ color: C.amber }}>{summary.action.length}</b> kailangan ng aksyon</>}
          {summary.action.length > 0 && summary.stale.length > 0 && " · "}
          {summary.stale.length > 0 && <><b style={{ color: C.violet }}>{summary.stale.length}</b> walang galaw 30+ araw</>}
          {summary.overdue > 0 && <span style={{ color: C.rose, fontWeight: 700 }}> · {summary.overdue} lagpas na sa re-submit</span>}
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 14 }}>
          {top.map((it) => <Row key={it.key} it={it} onOpen={onOpenCase} />)}
          {more > 0 && <p style={{ fontSize: 12, color: C.faint, paddingLeft: 4 }}>…at {more} pa</p>}
        </div>

        <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 16, fontSize: 12, color: C.dim, cursor: "pointer" }}>
          <input type="checkbox" checked={snooze} onChange={(e) => setSnooze(e.target.checked)} style={{ width: 16, height: 16 }} />
          Huwag nang ipakita ngayong araw
        </label>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 14, justifyContent: "flex-end" }}>
          <button className="dm-btn" onClick={close} style={{ background: "transparent", color: C.text, border: `1px solid ${C.line}`, fontSize: 13, padding: "10px 16px" }}>
            Mamaya na
          </button>
          <button className="dm-btn" onClick={() => onOpenPage(snooze)} autoFocus
            style={{ background: "#fff", color: "#0c1a29", border: "none", fontSize: 13, padding: "10px 16px" }}>
            Buksan ang DENR Monitoring
          </button>
        </div>
      </div>
    </div>
  );
}
