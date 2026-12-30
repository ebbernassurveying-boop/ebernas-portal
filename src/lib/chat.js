// src/lib/chat.js — lohika ng Messenger (walang Firebase, para madaling i-test)
export const TEAM = "team";
/** Nakabukas ba bilang hiwalay na Messenger app (/msger)? */
export const isMsgerApp = () => typeof window !== "undefined" && /^\/msger\/?$/.test(window.location.pathname);
export const me_ = (email) => String(email || "").trim().toLowerCase();
export const safeKey = (email) => me_(email).replace(/[^a-z0-9]/g, "_");
export const dmId = (a, b) => `dm__${[safeKey(a), safeKey(b)].sort().join("__")}`;
export const caseId = (key) => `case__${encodeURIComponent(key).replace(/\./g, "%2E").slice(0, 1200)}`;

export function threadTitle(t, me, people) {
  if (t.type === "team") return "Whole team";
  if (t.type === "group") return t.title || "Group";
  if (t.type === "case") return t.title || "Case";
  const other = (t.members || []).find((x) => x !== me_(me));
  return people.find((p) => p.email === other)?.name || t.names?.[safeKey(other)] || other || "Direct message";
}
export const isUnread = (t, me) => !!t.lastAt && t.lastBy !== me_(me) && t.lastAt > Number(t.reads?.[safeKey(me)] || 0);
export const previewOf = (m) => (m.deleted ? "Message deleted" : m.text || (m.sticker ? "Sticker" : m.file ? `File: ${m.file.name}` : ""));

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
  return people.filter((p) => p.mobile && (!["dm", "group"].includes(thread.type) || (thread.members || []).includes(p.email))).map((p) => p.mobile);
}

/** Kanya-kanya ang sticker: sarili lang ang nagagamit. Ang mukha ni Engr. Bernas ay sa account lang niya. */
export const BUILT_IN_OWNER = "e.b.bernassurveying@gmail.com";
export const usableStickers = (stickers, me) => [...stickers.filter((s) => !s.hidden && s.by === me), ...(me === BUILT_IN_OWNER ? BUILT_IN : [])];
/** Mga kasamang sticker ng app (public/stickers). Ang id sa mensahe ay "eb:pangalan". */
export const BUILT_IN = [["ok", "OK"], ["salamat", "Salamat po"], ["on-the-way", "On the way"], ["survey", "Survey mode"], ["tapos-na", "Tapos na"], ["approved", "Approved"], ["bilisan", "Bilisan natin"], ["gutom", "Gutom na"], ["init", "Ang init"], ["ulan", "Umuulan pa"], ["pagod", "Pagod na"], ["sahod", "Sahod na"]]
  .map(([k, name]) => ({ id: `eb:${k}`, name, img: `${process.env.PUBLIC_URL || ""}/stickers/${k}.webp` }));
export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];
/** { safeKey: {e, n} } → [{ e, names }] ayon sa ayos ng REACTIONS. Walang laman ang e kapag binawi. */
export const reactionList = (m) => REACTIONS.map((e) => ({ e, names: Object.values(m.reactions || {}).filter((x) => x?.e === e).map((x) => x.n) })).filter((x) => x.names.length);

/** Puro emoji lang (hanggang 6) → palakihin sa usapan. */
export function isJumbo(text) {
  const t = String(text || "").trim();
  if (!t || /[0-9#*]/.test(t) || !/^(?:\p{Extended_Pictographic}|\p{Emoji_Component}|\s)+$/u.test(t)) return false;
  return (t.match(/\p{Extended_Pictographic}/gu) || []).length <= 6;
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

export const initials = (name) => String(name || "?").replace(/^(engr|mr|ms|mrs|dr)\.?\s+/i, "").split(/\s+/).filter((x) => /^[\p{L}\d]/u.test(x)).slice(0, 2).map((x) => [...x][0]).join("").toUpperCase() || "?";
export const hueOf = (key) => { let h = 0; for (const c of String(key)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };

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
