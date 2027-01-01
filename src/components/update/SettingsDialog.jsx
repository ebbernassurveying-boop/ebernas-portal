import React, { useCallback, useEffect, useState } from "react";
import { hasNewVersion } from "../../lib/appUpdate";
import { VERSION, VERSION_DATE, latestInfo, niceDate, desktopVersion, older } from "../../lib/version";

/* Settings: version ng app, pag-check ng update, at kung ano ang bago. */
export default function SettingsDialog({ name, onClose, onLogout, onChangePassword, movedCount }) {
  const [state, setState] = useState("checking");      // checking | latest | new | error
  const [info, setInfo] = useState(null);
  const desk = desktopVersion();
  const [moved, setMoved] = useState(null);
  useEffect(() => { let on = true; if (movedCount) movedCount().then((m) => on && setMoved(m)).catch(() => {}); return () => { on = false; }; }, [movedCount]);
  const check = useCallback(async () => {
    setState("checking");
    try { const [isNew, i] = await Promise.all([hasNewVersion(), latestInfo()]); setInfo(i); setState(isNew || Number(i.version) > Number(VERSION) ? "new" : "latest"); }
    catch { setState("error"); }
  }, []);
  useEffect(() => { check(); }, [check]);
  useEffect(() => { const k = (e) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const btn = { minHeight: 46, padding: "8px 16px", borderRadius: 12, fontFamily: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer", border: "1px solid #b9c7bf", background: "#fff", color: "#0c1a29" };
  const main = { ...btn, border: 0, background: "#1f5c43", color: "#fff" };
  return (
    <div onClick={(e) => { if (e.target === e.currentTarget) onClose(); }} style={{ position: "fixed", inset: 0, zIndex: 550, background: "rgba(4,10,17,.75)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, fontFamily: "'Sora',sans-serif" }}>
      <div role="dialog" aria-modal="true" aria-label="Settings" style={{ width: "100%", maxWidth: 440, maxHeight: "90vh", overflowY: "auto", background: "#fff", color: "#0c1a29", borderRadius: 20, padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}><h2 style={{ margin: 0, flex: 1, fontSize: 20, fontWeight: 800 }}>Settings</h2><button autoFocus onClick={onClose} style={btn}>Close</button></div>
        {onChangePassword && <section style={{ margin: "16px 0", paddingBottom: 16, borderBottom: "1px solid #dfe6ea" }}>
          <p style={{ margin: "0 0 8px", fontSize: 15, fontWeight: 700 }}>Security</p>
          <button onClick={onChangePassword} style={{ ...btn, width: "100%", textAlign: "left" }}>🔑 Palitan ang password</button>
          {moved && moved.total > 0 && <p style={{ margin: "10px 0 0", fontSize: 14, color: "#4a5a69", lineHeight: 1.5 }}><b style={{ color: "#0c1a29" }}>Protektadong login: {moved.moved} sa {moved.total}</b><br />{moved.left.length ? `Hindi pa: ${moved.left.join(", ")}. Kusa itong malilipat sa susunod nilang login.` : "Nalipat na ang lahat."}</p>}
        </section>}
        <p style={{ margin: "14px 0 0", fontSize: 28, fontWeight: 800 }}>Version {VERSION}</p>
        <p style={{ margin: 0, fontSize: 14, color: "#4a5a69" }}>{niceDate(VERSION_DATE)}{desk && `, desktop app ${desk}`}</p>
        <div aria-live="polite" style={{ margin: "14px 0", padding: 14, borderRadius: 14, background: state === "new" ? "#fdf1d3" : state === "error" ? "#fde4e4" : "#eaf3ee", fontSize: 14 }}>
          {state === "checking" && "Checking for updates..."}
          {state === "latest" && <b>You have the latest version.</b>}
          {state === "error" && "Can't check right now. Connect to the internet and try again."}
          {state === "new" && <><b>{Number(info?.version) > Number(VERSION) ? `Version ${info.version} is available.` : "A new update is available."}</b><br />Save your work first, then update.</>}
        </div>
        {state === "new" ? <button onClick={() => window.location.reload()} style={{ ...main, width: "100%" }}>Update now</button>
          : <button onClick={check} disabled={state === "checking"} style={{ ...main, width: "100%" }}>Check for update</button>}
        {desk && info?.desktop && older(desk, info.desktop) && <p style={{ fontSize: 14, margin: "12px 0 0" }}>May mas bagong installer ang desktop app ({info.desktop}). Hingin kay Engr. Bernas at i-install sa ibabaw ng luma.</p>}
        {info?.notes?.length > 0 && <><p style={{ margin: "18px 0 6px", fontSize: 15, fontWeight: 700 }}>What's new{state === "new" && Number(info.version) > Number(VERSION) ? ` in version ${info.version}` : ""}</p>
          <ul style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.6 }}>{info.notes.map((n) => <li key={n}>{n}</li>)}</ul></>}
        <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid #dfe6ea", display: "flex", gap: 10, alignItems: "center" }}>
          <p style={{ margin: 0, flex: 1, minWidth: 0, fontSize: 14, overflowWrap: "anywhere" }}>{name}</p><button onClick={onLogout} style={btn}>Logout</button></div>
      </div>
    </div>
  );
}
