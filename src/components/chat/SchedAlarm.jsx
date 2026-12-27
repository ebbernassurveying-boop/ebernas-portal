import React, { useEffect, useRef, useState } from "react";
import { alarmsDue, schedText } from "../../lib/schedChat";

/* Alarm ng sked: tumutunog habang nakabukas ang portal o Messenger, hanggang pindutin ang OK. */
const KEY = "ebernas_alarm_done";
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; } };

export default function SchedAlarm({ schedules, employees, email, isAdmin, groups }) {
  const [due, setDue] = useState([]);
  const told = useRef(new Set());
  useEffect(() => {
    const check = () => setDue((old) => {
      const next = alarmsDue(schedules, { email, isAdmin, groups: groups.split(",") }, Date.now(), read());
      return next.map((x) => x.key).join() === old.map((x) => x.key).join() ? old : next;
    });
    check();
    const t = setInterval(check, 20000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", check); };
  }, [schedules, email, isAdmin, groups]);
  // Ang mga sked bukas ay iisang alarm; ang malapit nang magsimula ay isa-isa
  const now_ = !due.length ? [] : due[0].eve ? due : [due[0]];
  const s = now_.length > 0, k = now_.map((x) => x.key).join("|");
  const title = now_[0]?.eve ? "⏰ Tomorrow's schedule" : "⏰ Schedule reminder";
  const body = now_.map((x) => schedText("new", x.s, employees).split("\n").slice(1).join("\n")).join("\n\n");

  useEffect(() => {
    if (!s) return undefined;
    if (!told.current.has(k) && "Notification" in window && Notification.permission === "granted") {
      told.current.add(k);
      const opt = { body, tag: `alarm_${k}`, requireInteraction: true, vibrate: [400, 200, 400, 200, 400], icon: "/msger192.png" };
      if (navigator.serviceWorker?.controller) navigator.serviceWorker.ready.then((r) => r.showNotification(title, opt)).catch(() => {});
      else { try { new Notification(title, opt); } catch { /* hindi suportado */ } }
    }
    let ctx;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return undefined; }
    const ring = () => {
      ctx.resume?.().catch?.(() => {});
      navigator.vibrate?.([300, 150, 300]);
      [0, 0.25, 0.5].forEach((d) => {
        const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + d;
        o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.4, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
        o.start(at); o.stop(at + 0.22);
      });
    };
    ring();
    const t = setInterval(ring, 2000), quiet = setTimeout(() => clearInterval(t), 60000);     // isang minuto lang ang tunog
    return () => { clearInterval(t); clearTimeout(quiet); ctx.close?.().catch?.(() => {}); };
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!s) return null;
  const ok = () => { try { localStorage.setItem(KEY, JSON.stringify([...read(), ...now_.map((x) => x.key)].slice(-200))); } catch { /* private mode */ } setDue((d) => d.filter((x) => !now_.some((y) => y.key === x.key))); };
  return (
    <div role="alertdialog" aria-modal="true" aria-label="Schedule reminder" style={{ position: "fixed", inset: 0, zIndex: 700, background: "rgba(4,10,17,.88)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, fontFamily: "'Sora',sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 420, background: "#fff", color: "#0c1a29", borderRadius: 20, padding: 22 }}>
        <p style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{title}</p>
        <p style={{ margin: "12px 0 18px", fontSize: 16, lineHeight: 1.6, whiteSpace: "pre-wrap", maxHeight: "50vh", overflowY: "auto" }}>{body}</p>
        <button autoFocus onClick={ok} style={{ width: "100%", minHeight: 52, border: 0, borderRadius: 14, background: "#1f5c43", color: "#fff", fontFamily: "inherit", fontSize: 17, fontWeight: 700, cursor: "pointer" }}>OK, stop alarm</button>
      </div>
    </div>
  );
}
