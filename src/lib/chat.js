// src/lib/chat.js — lohika ng Messenger (walang Firebase, para madaling i-test)
export const TEAM = "team";
/** Nakabukas ba bilang hiwalay na Messenger app (/msger)? */
export const isMsgerApp = () => typeof window !== "undefined" && /^\/msger\/?$/.test(window.location.pathname);
export const me_ = (email) => String(email || "").trim().toLowerCase();
export const safeKey = (email) => me_(email).replace(/[^a-z0-9]/g, "_");
export const dmId = (a, b) => `dm__${[safeKey(a), safeKey(b)].sort().join("__")}`;
export const caseId = (key) => `case__${encodeURIComponent(key).replace(/\./g, "%2E").slice(0, 1200)}`;

export function threadTitle(t, me, people) {
  if (t.type === "team") return "Buong team";
  if (t.type === "case") return t.title || "Case";
  const other = (t.members || []).find((x) => x !== me_(me));
  return people.find((p) => p.email === other)?.name || t.names?.[safeKey(other)] || other || "Direct message";
}
export const isUnread = (t, me) => !!t.lastAt && t.lastBy !== me_(me) && t.lastAt > Number(t.reads?.[safeKey(me)] || 0);
export const previewOf = (m) => (m.deleted ? "Binura ang mensahe" : m.text || (m.file ? `File: ${m.file.name}` : ""));

/** Mga puwedeng ka-chat: approved na empleyado + admin, walang doble, hindi kasama ang sarili. */
export function contactsOf(employees, admins, me) {
  const map = new Map();
  admins.forEach((a) => map.set(me_(a.email), { email: me_(a.email), name: a.name }));
  (employees || []).filter((e) => e.approved && e.email).forEach((e) => map.set(me_(e.email), { email: me_(e.email), name: e.name || e.displayName || e.email, mobile: e.mobile || e.contact_number || map.get(me_(e.email))?.mobile || "" }));
  map.delete(me_(me));
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Link na nagbubukas ng Text app ng cellphone, nakalagay na ang number at mensahe.
    Libre tumanggap ng SMS, kaya aabot kahit walang load o data ang tatanggap. */
export function smsLink(numbers, body, ios = false) {
  const nums = [...new Set(numbers.map((n) => String(n || "").replace(/[^\d+]/g, "")).filter((n) => n.length >= 10))].join(",");
  const text = encodeURIComponent(body);
  return ios ? `sms:/open?addresses=${nums}&body=${text}` : `sms:${nums}?body=${text}`;
}
export function smsNumbers(thread, me, people) {
  return people.filter((p) => p.mobile && (thread.type !== "dm" || thread.members.includes(p.email))).map((p) => p.mobile);
}

const bare = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
export function matchMessage(m, query) {
  if (m.deleted) return false;
  const hay = bare(`${m.text} ${m.file?.name || ""} ${m.byName}`);
  return bare(query).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}
export const isImage = (f) => /^image\/(jpe?g|png|gif|webp)$/i.test(f?.type || "") || /\.(jpe?g|png|gif|webp)$/i.test(f?.name || "");
export const fileSize = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round((n || 0) / 1024))} KB`);
export const MAX_FILE = 50 * 1024 * 1024;

/** Hinahati ang text para maging link ang http(s). */
export const splitLinks = (text) => String(text || "").split(/(https?:\/\/[^\s<>"]+)/g).filter(Boolean).map((s) => ({ s, link: /^https?:\/\//.test(s) }));

/** Pinagsasama ayon sa araw. */
export function byDay(list) {
  const out = [];
  list.forEach((m) => {
    const d = new Date(m.at).toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
    if (!out.length || out[out.length - 1].d !== d) out.push({ d, items: [] });
    out[out.length - 1].items.push(m);
  });
  return out;
}
