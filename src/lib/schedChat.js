import { dmId, me_ } from "./chat";
// src/lib/schedChat.js — mensahe ng schedule para sa Messenger (walang Firebase, para madaling i-test)
const nice = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
const clock = (t) => { const [h, m] = String(t).split(":").map(Number); return Number.isFinite(h) ? `${h % 12 || 12}:${String(m || 0).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}` : ""; };
const lotOf = (s) => (s.lotNo ? (/lot/i.test(s.lotNo) ? s.lotNo : `Lot ${s.lotNo}`) : "");
const namesOf = (s, employees) => (s.assignedEmployees || []).map((id) => { const e = (employees || []).find((x) => (x.email || x.id) === id); return e ? e.name || e.displayName || e.email : ""; }).filter(Boolean);
const lines = (s, employees) => [
  [s.surveyType || s.type, lotOf(s)].filter(Boolean).join(", "), s.title && s.title !== s.lotNo ? s.title : "",
  s.client && `Client: ${s.client}`, s.location && `Location: ${s.location}`, s.contact && `Contact: ${s.contact}`,
  namesOf(s, employees).length ? `Assigned: ${namesOf(s, employees).join(", ")}` : "", s.remarks && `Notes: ${s.remarks}`,
].filter(Boolean);
const HEAD = { new: "📅 New schedule", changed: "✏️ Schedule changed", cancelled: "❌ Schedule cancelled" };
export const schedText = (kind, s, employees) => [HEAD[kind], [nice(s.date), s.time && clock(s.time)].filter(Boolean).join(", "), ...lines(s, employees)].join("\n");

const KEYS = ["title", "client", "type", "surveyType", "lotNo", "date", "time", "location", "contact", "remarks"];
export const schedChanged = (a, b) => KEYS.some((k) => String(a[k] || "") !== String(b[k] || "")) || [...(a.assignedEmployees || [])].sort().join() !== [...(b.assignedEmployees || [])].sort().join();

/** Mga usapang padadalhan ng sked: buong team, isang group, o tig-iisa sa mga naka-assign. */
export function chatsFor(s, sender) {
  if (s.chatTo === "none") return [];
  if (s.chatTo !== "assigned") return [s.chatTo || "team"];
  const from = me_(sender);
  return [...new Set((s.assignedEmployees || []).map(me_))].filter((x) => x && x !== from).map((x) => dmId(from, x));
}
const manila = (ms) => { const p = new Date(ms + 8 * 3600e3); return { day: p.toISOString().slice(0, 10), hour: p.getUTCHours() }; };
/** Mga paalalang dapat naipadala na ngayon: para bukas (mula 5 PM) at para ngayon (5 AM hanggang 5 PM). */
export function dueReminders(schedules, employees, now, denr = []) {
  const { day, hour } = manila(now), tomorrow = manila(now + 864e5).day;
  const want = hour >= 17 ? { date: tomorrow, head: "⏰ Tomorrow's schedule" } : hour >= 5 ? { date: day, head: "⏰ Today's schedule" } : null;
  if (!want) return [];
  const by = new Map();
  (schedules || []).filter((s) => s.date === want.date && !s.done && s.chatTo !== "none").sort((a, b) => String(a.time || "99").localeCompare(String(b.time || "99")))
    .forEach((s) => (s.chatTo === "assigned" && !s.by ? [] : chatsFor(s, s.by)).forEach((c) => by.set(c, [...(by.get(c) || []), s])));
  const dueDenr = denr.filter((e) => e.due && e.date === want.date);
  if (dueDenr.length && !by.has("team")) by.set("team", []);
  return [...by].map(([chat, list]) => ({
    chat, id: `sked_${want.date}_${hour >= 17 ? "eve" : "day"}`,
    text: [`${want.head}\n${nice(want.date)}`, ...list.map((s) => [s.time ? clock(s.time) : "No time set", ...lines(s, employees)].join("\n")),
      ...(chat === "team" && dueDenr.length ? [["DENR / LRA", ...dueDenr.slice(0, 15).map((e) => `• ${e.key}: ${e.text}`), dueDenr.length > 15 && `at ${dueDenr.length - 15} pa`].filter(Boolean).join("\n")] : [])].join("\n\n"),
  }));
}

// ── ALARM ──
export const ALARMS = [["none", "No alarm"], ["30", "30 minutes before"], ["60", "1 hour before"], ["120", "2 hours before"], ["720", "12 hours before"]];
export const startOf = (s) => (s.date && s.time ? Date.parse(`${s.date}T${s.time}:00+08:00`) : NaN);
export const EVE_HOUR = 19;                                  // gabi bago ang sked, 7 PM
/** [{ key, eve, s }]  gabi bago (7 PM hanggang hatinggabi, kahit walang oras ang sked), at bago ang mismong oras. */
export function alarmsDue(schedules, { email, isAdmin, groups }, now, dismissed = []) {
  const out = [];
  (schedules || []).forEach((s) => {
    const who = s.assignedEmployees || [];
    if (s.done || !s.date) return;
    if (who.length && !isAdmin && !who.some((x) => String(x).toLowerCase() === String(email).toLowerCase())) return;
    // Walang naka-assign pero sa isang group ipinadala → members lang ng group
    if (!who.length && !isAdmin && groups && String(s.chatTo || "").startsWith("group__") && !groups.includes(s.chatTo)) return;
    const midnight = Date.parse(`${s.date}T00:00:00+08:00`), at = startOf(s), before = s.alarm || "60";
    if (s.eve !== false && now >= midnight - (24 - EVE_HOUR) * 3600e3 && now < midnight) out.push({ key: `${s.id}_${s.date}_eve`, eve: true, s });
    if (before !== "none" && Number.isFinite(at) && now >= at - Number(before) * 60000 && now < at) out.push({ key: `${s.id}_${s.date}_${s.time}_${before}`, eve: false, s });
  });
  return out.filter((x) => !dismissed.includes(x.key)).sort((x, y) => Number(x.eve) - Number(y.eve) || String(x.s.time || "99").localeCompare(String(y.s.time || "99")));
}
/** Maliit na kopya ng sked na nakakabit sa mensahe, para sa "Add to phone calendar". */
export const schedCard = (s) => ({ date: s.date, time: s.time || "", title: [s.surveyType || s.type, lotOf(s), s.client].filter(Boolean).join(", "), place: s.location || "", note: [s.contact && `Contact: ${s.contact}`, s.remarks].filter(Boolean).join("\n") });
const stamp = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
const span = (c) => { const at = startOf(c); if (Number.isFinite(at)) return [stamp(at), stamp(at + 2 * 3600e3)]; const d = c.date.replace(/-/g, ""); return [d, stamp(Date.parse(`${c.date}T00:00:00Z`) + 864e5).slice(0, 8)]; };
export const googleCalendarLink = (c) => `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: "TEMPLATE", text: c.title, dates: span(c).join("/"), location: c.place, details: c.note, ctz: "Asia/Manila" })}`;
const esc = (s) => String(s || "").replace(/[\\;,]/g, (x) => `\\${x}`).replace(/\n/g, "\\n");
export function icsText(c, uid) {
  const [a, b] = span(c), day = a.length === 8;
  const alarm = (t) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(c.title)}`, `TRIGGER:${t}`, "END:VALARM"];
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//EB Bernas//Portal//EN", "BEGIN:VEVENT", `UID:${uid}@ebernas-portal`, `DTSTAMP:${stamp(Date.now())}`,
    `DTSTART${day ? ";VALUE=DATE" : ""}:${a}`, `DTEND${day ? ";VALUE=DATE" : ""}:${b}`, `SUMMARY:${esc(c.title)}`, `LOCATION:${esc(c.place)}`, `DESCRIPTION:${esc(c.note)}`,
    ...alarm(day ? "-PT7H" : "-PT12H"), ...(day ? [] : alarm("-PT1H")), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
