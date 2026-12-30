import React, { useState } from "react";
import { cleanReceipt, sameReceipt } from "../../lib/receipts";

const box = { width: "100%", minHeight: 44, boxSizing: "border-box", background: "#0c1a29", border: "1px solid rgba(255,255,255,0.18)", borderRadius: 12, padding: "9px 12px", fontSize: 16, color: "#eaf1f8", fontFamily: "inherit" };

/** Babala lang kapag may kapareho; hindi pinipigilan ang pag-save. */
export function ReceiptWarning({ value, records, skip }) {
  const same = sameReceipt(value, records, skip);
  if (!same.length) return null;
  return <p role="alert" style={{ fontSize: 12, color: "#fbbf24", marginTop: 6, lineHeight: 1.5 }}>May gumamit na ng receipt no. na ito: {same.slice(0, 3).map((r) => r.client || r.title || "walang pangalan").join(", ")}. Pakisuri muna.</p>;
}

export function ReceiptInput({ value, onChange, records = [], skip, label = "Receipt No.", ...rest }) {
  return (
    <label style={{ display: "block" }}>
      <span style={{ display: "block", fontSize: 12, fontWeight: 700, color: "rgba(222,234,246,0.75)", marginBottom: 6 }}>{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Hal. 1234 o 1234, 1235" autoComplete="off" style={box} {...rest} />
      <ReceiptWarning value={value} records={records} skip={skip} />
    </label>
  );
}

/** Sa detalye ng schedule: makita, ilagay, o itama ang receipt no. */
export default function ReceiptBox({ schedule, schedules, onSave }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState("");
  const [msg, setMsg] = useState("");
  const save = async () => {
    setMsg("Sine-save...");
    // Walang signal: naka-save na sa device at kusang papasok, kaya hindi na hinihintay ang server
    const slow = new Promise((ok) => setTimeout(() => ok("slow"), 4000));
    try { const r = await Promise.race([onSave(cleanReceipt(v)), slow]); setEdit(false); setMsg(r === "slow" ? "Naka-save sa device. Papasok sa portal kapag may signal." : ""); } catch (e) { setMsg(`Hindi na-save (${e?.code || "error"}). Subukan ulit.`); }
  };
  const btn = { minHeight: 42, padding: "8px 14px", fontSize: 12 };
  return (
    <div style={{ background: "rgba(0,0,0,0.15)", borderRadius: 12, padding: "10px 14px" }}>
      {edit ? (
        <>
          <ReceiptInput value={v} onChange={setV} records={schedules} skip={(s) => s.id === schedule.id} autoFocus />
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button className="btn-primary" style={btn} onClick={save}>I-save</button>
            <button className="btn-outline" style={btn} onClick={() => { setEdit(false); setMsg(""); }}>Kanselahin</button>
          </div>
        </>
      ) : (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 12, color: "rgba(222,234,246,0.65)", marginBottom: 2 }}>Receipt No.</p>
            <p style={{ fontSize: 14, fontWeight: 700, overflowWrap: "anywhere" }}>{schedule.receiptNo || "Wala pa"}</p>
          </div>
          <button className="btn-outline" style={btn} onClick={() => { setV(schedule.receiptNo || ""); setEdit(true); }}>{schedule.receiptNo ? "Itama" : "Ilagay"}</button>
        </div>
      )}
      {msg && <p role="status" style={{ fontSize: 12, marginTop: 6 }}>{msg}</p>}
    </div>
  );
}
