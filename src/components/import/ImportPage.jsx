import React, { useState, useRef } from "react";
import { saveCase } from "../../firebase";
import { statusUpdate } from "../../lib/importStatus";
import { SHEET_NAME, CASE_TYPES, parseSheetRows, buildImportedCase, makeCaseMatcher } from "../../lib/sheetRows";

// ── CDN LOADER (SheetJS) ─────────────────────────────────────────────────────
const XLSX_CDN = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
function loadXLSX() {
  return new Promise((resolve, reject) => {
    if (window.XLSX) return resolve(window.XLSX);
    const existing = document.querySelector(`script[src="${XLSX_CDN}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.XLSX));
      existing.addEventListener("error", reject);
      return;
    }
    const s = document.createElement("script");
    s.src = XLSX_CDN; s.async = true;
    s.onload = () => resolve(window.XLSX);
    s.onerror = reject;
    document.body.appendChild(s);
  });
}

// ── MAIN ─────────────────────────────────────────────────────────────────────
export default function ImportPage({ caseStore = {}, isAdmin, setActiveMenu }) {
  const [rows, setRows] = useState(null);      // parsed preview
  const [fileName, setFileName] = useState("");
  const [defaultType, setDefaultType] = useState(CASE_TYPES[0]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(null);
  const inputRef = useRef(null);

  if (!isAdmin) {
    return <div style={{ padding: 20, textAlign: "center", color: "rgba(222,234,246,0.5)" }}>👀 Admin lang ang may access.</div>;
  }

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr(""); setDone(null); setRows(null); setFileName(file.name);
    try {
      const XLSX = await loadXLSX();
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array", cellDates: true });
      if (!wb.SheetNames.includes(SHEET_NAME)) {
        setErr(`Walang "${SHEET_NAME}" na sheet. Nakita: ${wb.SheetNames.join(", ")}`);
        return;
      }
      const ws = wb.Sheets[SHEET_NAME];
      const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, cellDates: true });

      const today = new Date().toLocaleDateString("en-CA");
      const match = makeCaseMatcher(caseStore);
      const parsed = parseSheetRows(aoa).map((row) => {
        // Naka-encode na? (kahit iba ang laki ng titik / space / gitling)
        const m = match(row);
        if (m.ambiguous) return { ...row, dup: true, update: null, ambiguous: m.ambiguous };
        const dup = !!m.key;
        const key = m.key || row.key;   // isusulat sa KASALUKUYANG case, hindi gagawa ng bago
        return { ...row, key, dup, update: dup ? statusUpdate(caseStore[key], row, today) : null };
      });
      if (!parsed.length) setErr("Walang nabasang row na may Claimant at Lot Number.");
      setRows(parsed);
    } catch (e2) {
      setErr("Hindi mabasa ang file: " + (e2?.message || e2));
    }
  };

  const buildCase = (row) => buildImportedCase(row, defaultType, "excel");

  const runImport = async () => {
    if (!rows) return;
    const todo = rows.filter(r => !r.dup || r.update);
    if (!todo.length) { setErr("Walang bago at walang nagbago — pareho na ang portal at ang Excel."); return; }
    setBusy(true); setProgress(0); setErr("");
    let ok = 0, failed = 0;
    let updated = 0;
    const CHUNK = 20;
    for (let i = 0; i < todo.length; i += CHUNK) {
      const batch = todo.slice(i, i + CHUNK);
      const res = await Promise.allSettled(batch.map(r => saveCase(r.key, r.update ? r.update.data : buildCase(r), { source: "excel" })));
      for (let j = 0; j < res.length; j++) {
        if (res[j].status !== "fulfilled") failed++;
        else if (batch[j].update) updated++;
        else ok++;
      }
      setProgress(Math.round(Math.min(i + CHUNK, todo.length) / todo.length * 100));
    }
    setBusy(false);
    setDone({ ok, updated, failed, skipped: rows.length - todo.length });
  };

  const newCount = rows ? rows.filter(r => !r.dup).length : 0;
  const updCount = rows ? rows.filter(r => r.update).length : 0;
  const dupCount = rows ? rows.length - newCount - updCount : 0;
  const workCount = newCount + updCount;
  const apprCount = rows ? rows.filter(r => r.isApproved && !r.dup).length : 0;

  const box = { background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 16, padding: 18 };
  const pill = (bg, color) => ({ background: bg, color, padding: "5px 12px", borderRadius: 20, fontSize: 12, fontWeight: 700 });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div>
        <p style={{ fontSize: 11, fontWeight: 700, color: "rgba(222,234,246,0.4)", textTransform: "uppercase", letterSpacing: "0.1em" }}>Bulk Encoding</p>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: "#eaf1f8", margin: "2px 0 0" }}>📥 Import mula sa Excel</h2>
      </div>

      <div style={box}>
        <p style={{ fontSize: 13, color: "rgba(222,234,246,0.6)", lineHeight: 1.6, marginBottom: 14 }}>
          Babasahin ang <b>&ldquo;{SHEET_NAME}&rdquo;</b> na sheet lang — ito ang master list, kasama na dito ang APPROVED,
          ON PROCESS, at REJECTED. Ang naka-encode na ay ia-update lang kung nagbago ang <b>status</b> o <b>unit</b> —
          itatala ang petsa para sa &ldquo;araw walang galaw&rdquo; sa DENR Monitoring.
        </p>
        <input ref={inputRef} type="file" accept=".xlsx,.xls" onChange={handleFile} style={{ display: "none" }} />
        <button onClick={() => inputRef.current?.click()} className="btn-primary" style={{ padding: "10px 20px", fontSize: 13 }}>
          📂 Pumili ng Excel File
        </button>
        {fileName && <span style={{ marginLeft: 12, fontSize: 12, color: "rgba(222,234,246,0.5)" }}>{fileName}</span>}
      </div>

      {err && (
        <div style={{ ...box, background: "rgba(251,113,133,0.08)", border: "1px solid rgba(251,113,133,0.3)", color: "#fb7185", fontSize: 13 }}>⚠️ {err}</div>
      )}

      {done && (
        <div style={{ ...box, background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.3)" }}>
          <p style={{ color: "#34d399", fontSize: 15, fontWeight: 800, marginBottom: 6 }}>✅ Tapos na ang import!</p>
          <p style={{ fontSize: 13, color: "rgba(222,234,246,0.7)" }}>
            Na-import: <b>{done.ok}</b> · Na-update ang status: <b>{done.updated}</b> · Walang nagbago: <b>{done.skipped}</b>
            {done.failed > 0 && <> · <span style={{ color: "#fb7185" }}>Bigo: <b>{done.failed}</b></span></>}
          </p>
          <button onClick={() => setActiveMenu("overview")} className="btn-outline" style={{ marginTop: 12, padding: "7px 14px", fontSize: 12 }}>
            Tingnan sa Overview →
          </button>
        </div>
      )}

      {rows && !done && (
        <>
          <div style={box}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
              <span style={pill("rgba(96,165,250,0.15)", "#60a5fa")}>📊 {rows.length} nabasa</span>
              <span style={pill("rgba(52,211,153,0.15)", "#34d399")}>✨ {newCount} bago</span>
              {updCount > 0 && <span style={pill("rgba(251,191,36,0.15)", "#fbbf24")}>🔁 {updCount} nagbago ang status (ia-update)</span>}
              {dupCount > 0 && <span style={pill("rgba(255,255,255,0.06)", "rgba(222,234,246,0.5)")}>⏭️ {dupCount} walang nagbago (laktawan)</span>}
              <span style={pill("rgba(52,211,153,0.15)", "#34d399")}>🎉 {apprCount} approved</span>
            </div>

            <p style={{ fontSize: 10, color: "rgba(222,234,246,0.4)", marginBottom: 4 }}>Default Survey Type (pwede mong e-edit isa-isa sa portal pagkatapos)</p>
            <select value={defaultType} onChange={e => setDefaultType(e.target.value)}
              style={{ width: "100%", padding: "9px 12px", borderRadius: 10, background: "#14273a", color: "#eaf1f8", border: "1px solid rgba(255,255,255,0.12)", fontFamily: "inherit", fontSize: 13, marginBottom: 16 }}>
              {CASE_TYPES.map(t => <option key={t} value={t} style={{ background: "#14273a" }}>{t}</option>)}
            </select>

            {busy ? (
              <div>
                <div style={{ height: 8, borderRadius: 8, background: "rgba(255,255,255,0.08)", overflow: "hidden", marginBottom: 8 }}>
                  <div style={{ height: "100%", width: `${progress}%`, background: "#34d399", transition: "width 0.2s" }} />
                </div>
                <p style={{ fontSize: 12, color: "rgba(222,234,246,0.5)", textAlign: "center" }}>Ini-import… {progress}% — huwag isara ang page</p>
              </div>
            ) : (
              <button onClick={runImport} disabled={!workCount} className="btn-primary"
                style={{ width: "100%", padding: "12px 0", fontSize: 14, opacity: workCount ? 1 : 0.4, cursor: workCount ? "pointer" : "not-allowed" }}>
                ⚡ {[newCount && `I-import ang ${newCount} bago`, updCount && `i-update ang ${updCount}`].filter(Boolean).join(" at ") || "Walang gagawin"}
              </button>
            )}
          </div>

          <div style={{ ...box, padding: 0, overflow: "hidden" }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: "rgba(222,234,246,0.4)", textTransform: "uppercase", letterSpacing: "0.1em", padding: "14px 18px 8px" }}>
              Preview (unang 100)
            </p>
            <div style={{ overflowX: "auto", maxHeight: 460, overflowY: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead style={{ position: "sticky", top: 0, background: "#14273a" }}>
                  <tr>
                    {["", "Claimant", "Lot", "Location", "Trans ID", "Status"].map(h => (
                      <th key={h} style={{ textAlign: "left", padding: "8px 10px", color: "rgba(222,234,246,0.4)", fontWeight: 700, fontSize: 10, textTransform: "uppercase", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...rows].sort((a, b) => (b.update ? 2 : !b.dup ? 1 : 0) - (a.update ? 2 : !a.dup ? 1 : 0)).slice(0, 100).map((r, i) => (
                    <tr key={i} style={{ borderBottom: "1px solid rgba(255,255,255,0.04)", opacity: r.dup && !r.update ? 0.4 : 1 }}>
                      <td style={{ padding: "7px 10px" }}>{r.update ? "🔁" : r.dup ? "⏭️" : (r.isApproved ? "🎉" : "🔄")}</td>
                      <td style={{ padding: "7px 10px", color: "#eaf1f8", fontWeight: 600 }}>{r.claimant}</td>
                      <td style={{ padding: "7px 10px", color: "rgba(222,234,246,0.6)" }}>{r.lot}</td>
                      <td style={{ padding: "7px 10px", color: "rgba(222,234,246,0.45)" }}>{r.location}</td>
                      <td style={{ padding: "7px 10px", color: "rgba(222,234,246,0.45)" }}>{r.transId || "—"}</td>
                      <td style={{ padding: "7px 10px", color: r.update ? "#fbbf24" : r.isApproved ? "#34d399" : "rgba(222,234,246,0.5)", fontWeight: r.update ? 700 : 400 }}>
                        {r.ambiguous ? `⚠️ ${r.ambiguous.length} posibleng tugma sa portal — nilaktawan, tingnan muna`
                          : r.update ? r.update.changes.join(" · ") : (r.statusRaw || "—")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 100 && (
              <p style={{ fontSize: 11, color: "rgba(222,234,246,0.3)", textAlign: "center", padding: "10px" }}>
                +{rows.length - 100} pa — lahat ay isasama sa import
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
