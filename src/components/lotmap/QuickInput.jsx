import React, { useMemo, useState } from "react";
import { COLUMNS, parsePaste, planRows, rowsFromCases } from "../../lib/lotInput";

/* MABILIS NA INPUT: i-paste ang listahan galing Excel, o kunin sa mga case ng portal. */
export default function QuickInput({ munName, lots, dataOf, caseStore, onSave, onClose }) {
  const [text, setText] = useState("");
  const [fromCases, setFromCases] = useState(false);
  const [replace, setReplace] = useState(false);
  const [state, setState] = useState(null);      // { done, total, failed, finished }
  const caseRows = useMemo(() => rowsFromCases(caseStore, munName), [caseStore, munName]);
  const rows = useMemo(() => (fromCases ? caseRows : parsePaste(text)), [fromCases, caseRows, text]);
  const plan = useMemo(() => planRows(rows, lots, dataOf, { replace }), [rows, lots, dataOf, replace]);
  const running = state && !state.finished;

  const run = async () => {
    const todo = plan.ready; let done = 0, failed = 0;
    setState({ done, total: todo.length, failed });
    for (let i = 0; i < todo.length; i += 10) {
      const r = await Promise.allSettled(todo.slice(i, i + 10).map((x) => onSave(x.lot, x.values)));
      done += r.filter((x) => x.status === "fulfilled").length; failed += r.filter((x) => x.status !== "fulfilled").length;
      setState({ done, total: todo.length, failed });
    }
    setState({ done, total: todo.length, failed, finished: true });
    if (!failed) { setText(""); setFromCases(false); }
  };

  return (
    <div className="lm-win lm-quick" role="dialog" aria-label="Mabilis na input">
      <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
        <h3 style={{ flex: 1, fontSize: 18, fontWeight: 800 }}>Mabilis na input: {munName}</h3>
        <button className="lm-btn" onClick={onClose} disabled={running}>Isara</button>
      </div>
      <button className="lm-btn" aria-pressed={fromCases} style={{ width: "100%", marginTop: 12 }} disabled={!caseRows.length || running}
        onClick={() => { setFromCases(!fromCases); setState(null); }}>
        {caseRows.length ? `Kunin sa ${caseRows.length} case sa portal` : `Walang case sa portal para sa ${munName}`}
      </button>
      {!fromCases && (
        <label className="lm-field">I-paste ang mga row galing Excel
          <textarea className="lm-in" rows={6} value={text} onChange={(e) => { setText(e.target.value); setState(null); }} disabled={running} style={{ whiteSpace: "pre", overflowX: "auto" }} />
          <span className="lm-dim">Ayos ng column: {COLUMNS.map(([, n]) => n).join(", ")}. Kung may header ang kinopya mo, puwedeng iba ang ayos.</span>
        </label>
      )}
      {rows.length > 0 && !state?.finished && (
        <>
          <p style={{ fontSize: 14, marginTop: 12 }}><b>{plan.ready.length}</b> lote ang malalagyan. {plan.same > 0 && `${plan.same} ang walang magbabago. `}{plan.problems.length > 0 && `${plan.problems.length} ang lalaktawan.`}</p>
          <label style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 40, fontSize: 13 }}>
            <input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} style={{ width: 18, height: 18 }} />Palitan din ang may laman na
          </label>
          {plan.ready.slice(0, 6).map((x) => <p key={x.lot.i} className="lm-dim"><b style={{ color: "#eaf1f8" }}>Lot {x.lot.n}</b>: {COLUMNS.filter(([k]) => x.values[k]).map(([k, n]) => `${n} ${x.before[k] ? `${x.before[k]} → ` : ""}${x.values[k]}`).join(", ") || "ikakabit ang case"}</p>)}
          {plan.ready.length > 6 && <p className="lm-dim">at {plan.ready.length - 6} pa</p>}
          {plan.problems.length > 0 && <details style={{ marginTop: 8, fontSize: 13 }}><summary style={{ cursor: "pointer", minHeight: 32 }}>Mga lalaktawan ({plan.problems.length})</summary>
            {plan.problems.slice(0, 100).map((p, i) => <p key={i} className="lm-dim">Lot {p.lotNo}: {p.why}</p>)}</details>}
          <button className="lm-btn main" style={{ width: "100%", marginTop: 12 }} disabled={!plan.ready.length || running} onClick={run}>{running ? `Sine-save... ${state.done} sa ${state.total}` : `I-save ang ${plan.ready.length} lote`}</button>
        </>
      )}
      {state?.finished && <p role="status" style={{ marginTop: 12, fontSize: 14 }}>Na-save ang {state.done} lote.{state.failed > 0 && ` ${state.failed} ang hindi na-save. Subukan ulit.`}</p>}
    </div>
  );
}
