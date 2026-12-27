import React, { useEffect, useMemo, useState } from "react";
import { listenActivity } from "../../firebase";
import { summarizeByPerson, SOURCES, NO_NAME } from "../../lib/activity";

/* ACTIVITY LOG: sino ang gumawa ng ano, kailan, at saan (Portal / Google Sheet / Excel). Admin lang. */

const RANGES = [{ days: 1, label: "Ngayon" }, { days: 7, label: "7 araw" }, { days: 30, label: "30 araw" }];
const LIMIT = 1000;
const dim = "rgba(222,234,246,0.65)";
const line = "1px solid rgba(255,255,255,0.09)";
const SOURCE_COLOR = { portal: "#34d399", sheet: "#60a5fa", excel: "#fbbf24" };

const startOf = (days) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (days - 1)); return d.getTime(); };
const time = (ms) => new Date(ms).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });
const day = (ms) => new Date(ms).toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric" });
const idOf = (e) => (e.byName || NO_NAME).trim().toLowerCase();

export default function ActivityPage({ onOpenCase, caseStore = {} }) {
  const [days, setDays] = useState(1);
  const [entries, setEntries] = useState(null);
  const [error, setError] = useState("");
  const [person, setPerson] = useState("");
  const [source, setSource] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    setEntries(null); setError("");
    return listenActivity(startOf(days), LIMIT, setEntries, (e) => { setEntries([]); setError(e?.code || e?.message || "error"); });
  }, [days]);

  const people = useMemo(() => summarizeByPerson(entries), [entries]);
  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (entries || []).filter((e) =>
      (!person || idOf(e) === person) && (!source || e.source === source) &&
      (!s || `${e.caseKey} ${e.byName} ${(e.changes || []).join(" ")}`.toLowerCase().includes(s)));
  }, [entries, person, source, q]);

  const groups = [];
  shown.forEach((e) => {
    const d = day(e.at);
    if (!groups.length || groups[groups.length - 1].d !== d) groups.push({ d, items: [] });
    groups[groups.length - 1].items.push(e);
  });

  const chip = (on) => ({ padding: "9px 14px", minHeight: 40, borderRadius: 12, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
    border: line, background: on ? "#fff" : "transparent", color: on ? "#0c1a29" : "#eaf1f8" });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, flexWrap: "wrap" }}>
        <h2 className="section-title">Sino ang gumawa ng ano</h2>
        <div style={{ display: "flex", gap: 6 }}>
          {RANGES.map((r) => <button key={r.days} aria-pressed={days === r.days} onClick={() => setDays(r.days)} style={chip(days === r.days)}>{r.label}</button>)}
        </div>
      </div>

      {error && (
        <div role="alert" style={{ border: "1px solid rgba(251,113,133,0.4)", borderRadius: 14, padding: 14, fontSize: 13, color: "#fca5a5" }}>
          Hindi mabasa ang activity log ({error}). Kung "permission-denied", kailangang payagan ang "activity" collection sa Firestore Rules.
        </div>
      )}

      {people.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8 }}>
          {people.map((p) => {
            const on = person === p.id;
            return (
              <button key={p.id} aria-pressed={on} onClick={() => setPerson(on ? "" : p.id)}
                style={{ textAlign: "left", padding: 14, borderRadius: 16, cursor: "pointer", fontFamily: "inherit", color: "#eaf1f8",
                  background: on ? "rgba(52,211,153,0.12)" : "rgba(0,0,0,0.12)", border: on ? "1px solid #34d399" : line }}>
                <span style={{ display: "block", fontSize: 14, fontWeight: 700 }}>{p.name}</span>
                <span style={{ display: "block", fontSize: 13, marginTop: 4 }}>{p.total} update sa {p.cases} case</span>
                <span style={{ display: "block", fontSize: 12, color: dim, marginTop: 4 }}>Huli: {days === 1 ? time(p.lastAt) : `${new Date(p.lastAt).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}, ${time(p.lastAt)}`}</span>
              </button>
            );
          })}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <input className="search-input" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Hanapin sa activity log"
          placeholder="Hanapin ang client, lot o pagbabago" style={{ flex: "1 1 200px", minHeight: 40 }} />
        <select className="search-input" value={source} onChange={(e) => setSource(e.target.value)} aria-label="Saan ginawa" style={{ minHeight: 40, background: "#14273a" }}>
          <option value="">Lahat ng pinanggalingan</option>
          {Object.entries(SOURCES).map(([id, l]) => <option key={id} value={id}>{l}</option>)}
        </select>
      </div>

      {entries === null && <p style={{ color: dim, fontSize: 13 }}>Kinukuha ang listahan...</p>}
      {entries !== null && !error && shown.length === 0 && (
        <p style={{ color: dim, fontSize: 13, padding: "20px 0" }}>
          {entries.length ? "Walang tugma sa filter." : "Wala pang naitalang update sa panahong ito. Lalabas dito ang mga pagbabago mula nang ma-install ang bersyong ito."}
        </p>
      )}

      {groups.map((g) => (
        <section key={g.d}>
          <h3 style={{ fontSize: 13, fontWeight: 700, color: dim, marginBottom: 4 }}>{g.d}</h3>
          {g.items.map((e) => (
            <article key={e.id} style={{ borderTop: line, padding: "12px 0", display: "grid", gridTemplateColumns: "68px minmax(0,1fr)", gap: 10 }}>
              <span style={{ fontSize: 12, color: dim, paddingTop: 2 }}>{time(e.at)}</span>
              <div>
                <p style={{ fontSize: 13 }}>
                  <b>{e.byName || NO_NAME}</b>
                  <span style={{ color: SOURCE_COLOR[e.source] || dim, marginLeft: 8, fontSize: 12 }}>{SOURCES[e.source] || e.source}</span>
                </p>
                {caseStore[e.caseKey]
                  ? <button onClick={() => onOpenCase(e.caseKey)} style={{ background: "none", border: "none", padding: "4px 0", color: "#eaf1f8", fontFamily: "inherit", fontSize: 14, fontWeight: 600, textAlign: "left", textDecoration: "underline", textUnderlineOffset: 3, cursor: "pointer" }}>{e.caseKey}</button>
                  : <p style={{ fontSize: 14, fontWeight: 600, padding: "4px 0" }}>{e.caseKey}</p>}
                {(e.changes || []).map((c, i) => <p key={i} style={{ fontSize: 13, color: dim, lineHeight: 1.5 }}>{c}</p>)}
              </div>
            </article>
          ))}
        </section>
      ))}
      {entries && entries.length >= LIMIT && <p style={{ fontSize: 12, color: dim }}>Pinakabagong {LIMIT} lang ang ipinapakita. Pumili ng mas maikling panahon para makita ang lahat.</p>}
    </div>
  );
}
