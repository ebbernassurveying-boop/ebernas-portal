import React, { useEffect, useState } from "react";
import { isMsgerApp } from "../../lib/chat";

/* Sa cellphone, ang Messenger (/msger) ang ini-install, hindi ang buong portal.
   "I-install sa cellphone": sa telepono lang lumalabas, at hindi na kapag naka-install na.
   Android/Chrome: tunay na install button. iPhone: itinuturo ang Add to Home Screen. */
let saved = null;
const listeners = new Set();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { if (!isPhone()) return; e.preventDefault(); saved = e; listeners.forEach((f) => f(e)); });
}
const KEY = "ebernas_install_later";
function isPhone() { return /Android|iPhone|iPad/i.test(navigator.userAgent); }
const installed = () => window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator.standalone === true;
const snoozed = () => { try { return Number(localStorage.getItem(KEY) || 0) > Date.now(); } catch { return false; } };

export default function InstallApp() {
  const [ev, setEv] = useState(saved);
  const [hide, setHide] = useState(() => !isPhone() || installed() || snoozed());
  useEffect(() => {
    const done = () => setHide(true);
    listeners.add(setEv); window.addEventListener("appinstalled", done);
    return () => { listeners.delete(setEv); window.removeEventListener("appinstalled", done); };
  }, []);
  if (hide) return null;
  const ios = /iPhone|iPad/i.test(navigator.userAgent);
  const msger = isMsgerApp();
  const later = () => { try { localStorage.setItem(KEY, String(Date.now() + 7 * 864e5)); } catch { /* ok lang */ } setHide(true); };
  const install = async () => { ev.prompt(); const r = await ev.userChoice; saved = null; setEv(null); if (r?.outcome === "accepted") setHide(true); };
  const btn = { minHeight: 44, padding: "8px 16px", borderRadius: 12, fontFamily: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer" };
  return (
    <div role="region" aria-label="Install on phone" style={{ position: "fixed", zIndex: 450, left: 12, right: 12, bottom: 12, margin: "0 auto", maxWidth: 440, background: "#fff", color: "#0c1a29", borderRadius: 16, padding: 16, boxShadow: "0 12px 40px rgba(0,0,0,.5)", fontFamily: "'Sora',sans-serif" }}>
      <p style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{msger ? "Install Messenger" : "Only need Messenger on this phone?"}</p>
      <p style={{ fontSize: 13, lineHeight: 1.5, margin: "4px 0 12px" }}>
        {!msger ? "There is a separate app for team chats." : ev ? "It gets its own icon on your home screen." : ios ? "In Safari: tap Share, then Add to Home Screen." : "In Chrome: tap the three dots, then Add to Home screen or Install app."}</p>
      <div style={{ display: "flex", gap: 8 }}>
        {!msger && <a href="/msger" style={{ ...btn, background: "#0c1a29", color: "#fff", textDecoration: "none" }}>Open Messenger</a>}
        {msger && ev && <button onClick={install} style={{ ...btn, border: 0, background: "#0c1a29", color: "#fff" }}>Install</button>}
        <button onClick={later} style={{ ...btn, border: "1px solid #b9c7bf", background: "#fff", color: "#0c1a29" }}>{ev || !msger ? "Later" : "OK"}</button>
      </div>
    </div>
  );
}
