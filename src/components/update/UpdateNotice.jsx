import React, { useEffect, useState } from "react";
import { hasNewVersion } from "../../lib/appUpdate";

/* Lumalabas kapag may bagong na-deploy na bersyon. Tinitingnan pagbukas, kada 10 minuto,
   at pagbalik sa app. Ang tao ang pipindot, para walang mawalang tina-type. */
export default function UpdateNotice() {
  const [ready, setReady] = useState(false);
  const [later, setLater] = useState(false);
  useEffect(() => {
    let last = 0;
    const check = () => {
      if (document.hidden || Date.now() - last < 60000) return;
      last = Date.now();
      hasNewVersion().then((v) => { if (v) setReady(true); }).catch(() => {});
    };
    check();
    const t = setInterval(() => { setLater(false); check(); }, 10 * 60 * 1000);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", check); window.removeEventListener("online", check); };
  }, []);
  if (!ready || later) return null;
  const btn = { minHeight: 42, padding: "8px 16px", borderRadius: 12, fontFamily: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer" };
  return (
    <div role="status" style={{ position: "fixed", zIndex: 500, left: 16, right: 16, bottom: 16, margin: "0 auto", maxWidth: 440, background: "#fff", color: "#0c1a29", borderRadius: 16, padding: 16, boxShadow: "0 12px 40px rgba(0,0,0,.5)", fontFamily: "'Sora',sans-serif" }}>
      <p style={{ fontSize: 15, fontWeight: 700 }}>May bagong update ang portal</p>
      <p style={{ fontSize: 13, margin: "2px 0 12px" }}>I-save muna ang ginagawa mo bago mag-update.</p>
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={() => window.location.reload()} style={{ ...btn, border: 0, background: "#0c1a29", color: "#fff" }}>I-update ngayon</button>
        <button onClick={() => setLater(true)} style={{ ...btn, border: "1px solid #b9c7bf", background: "#fff", color: "#0c1a29" }}>Mamaya na</button>
      </div>
    </div>
  );
}
