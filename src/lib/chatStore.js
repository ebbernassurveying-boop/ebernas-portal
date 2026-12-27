// src/lib/chatStore.js — Messenger sa Firestore
//   chats/{id}               type, members, huling mensahe, reads
//   chats/{id}/messages/{}   ang mga mensahe
//   Storage: clients/_chat/{id}/...   mga file (kapareho ng folder ng ibang upload)
import { collection, doc, setDoc, getDoc, getDocs, onSnapshot, query, where, orderBy, limit } from "firebase/firestore";
import { ref, uploadBytes, uploadBytesResumable, getDownloadURL, deleteObject } from "firebase/storage";
import { db, storage } from "../firebase";
import { me_, safeKey, previewOf, isImage, dmId } from "./chat";

const rows = (s) => s.docs.map((d) => ({ ...d.data(), id: d.id }));
const messages = (id) => collection(db, "chats", id, "messages");
const quiet = (p) => p.catch((e) => console.warn("chat:", e?.message || e));

export const listenThreads = (email, cb, err) =>
  onSnapshot(query(collection(db, "chats"), where("members", "array-contains-any", ["*", me_(email)])), (s) => cb(rows(s)), err);
export const listenMessages = (id, max, cb, err) =>
  onSnapshot(query(messages(id), orderBy("at", "desc"), limit(max)), { includeMetadataChanges: true },
    (s) => cb(s.docs.map((d) => ({ ...d.data(), id: d.id, waiting: d.metadata.hasPendingWrites })).reverse()), err);

export const markRead = (id, email) => quiet(setDoc(doc(db, "chats", id), { reads: { [safeKey(email)]: Date.now() } }, { merge: true }));

/** Hindi hinihintay ang server: kapag offline, naka-pila at kusang ipapadala pagbalik ng internet. */
export function sendMessage(thread, user, { text = "", file = null, sticker = null, sched = null }, onError) {
  const by = me_(user.email), at = Date.now(), byName = user.displayName || user.name || user.email;
  const m = { at, by, byName, text, ...(file ? { file } : {}), ...(sticker ? { sticker } : {}), ...(sched ? { sched } : {}) };
  const p = Promise.all([
    setDoc(doc(messages(thread.id)), m),
    setDoc(doc(db, "chats", thread.id), {
      type: thread.type, ...(thread.type !== "group" ? { members: thread.members } : {}), // sa group, sa saveGroup lang nababago ang members
      ...(thread.title ? { title: thread.title } : {}), ...(thread.caseKey ? { caseKey: thread.caseKey } : {}),
      lastAt: at, lastBy: by, lastByName: byName, lastText: previewOf(m).slice(0, 140), reads: { [safeKey(by)]: at }, names: { [safeKey(by)]: byName },
    }, { merge: true }),
  ]);
  p.catch((e) => onError?.(e));
}
/** Gumawa o magbago ng group. Walang members = burado na (hindi na makikita ng sinuman). */
export function saveGroup(user, { id, title, members, owner }) {
  const by = me_(user.email), at = Date.now(), isNew = !id, gid = id || `group__${doc(collection(db, "chats")).id}`;
  const g = { type: "group", title, members, ...(isNew ? { owner: by, lastAt: at, lastBy: by, lastByName: user.displayName || user.email, lastText: "Group created", reads: { [safeKey(by)]: at } } : {}) };
  return { thread: { id: gid, owner: owner || by, ...g }, saved: setDoc(doc(db, "chats", gid), g, { merge: true }) };
}
const TEAM_THREAD = { id: "team", type: "team", members: ["*"] };
export const threadFor = (chatTo) => (!chatTo || chatTo === "team" ? TEAM_THREAD : { id: chatTo, type: "group" });

/** Mensahe ng portal mismo sa buong team (hal. mga pagbabago galing sa Google Sheet). */
export const postAsPortal = (byName, text) => sendMessage(TEAM_THREAD, { email: "portal", displayName: byName }, { text });

/** Ang usapan ng dalawang tao. */
export const directThread = (a, b) => ({ id: dmId(a, b), type: "dm", members: [me_(a), me_(b)].sort() });

/** Paalala ng schedule. Iisa ang id kada araw at chat, kaya hindi dodoble kahit maraming nakabukas. */
const posted = new Set();
export async function postReminder(r) {
  const key = `${r.chat}/${r.id}`;
  if (posted.has(key)) return;
  posted.add(key);
  try {
    const ref_ = doc(db, "chats", r.chat, "messages", r.id);
    if ((await getDoc(ref_)).exists()) return;
    const t = threadFor(r.chat), at = Date.now();
    await setDoc(ref_, { at, by: "schedule", byName: "Schedule", text: r.text });
    await setDoc(doc(db, "chats", r.chat), { ...(t.members ? { type: t.type, members: t.members } : {}), lastAt: at, lastBy: "schedule", lastByName: "Schedule", lastText: r.text.replace(/\n+/g, " ").slice(0, 140) }, { merge: true });
  } catch { posted.delete(key); }                              // offline: susubukan ulit
}
export const react = (thread, m, user, emoji) => {
  const k = safeKey(user.email), same = m.reactions?.[k]?.e === emoji;
  return setDoc(doc(db, "chats", thread.id, "messages", m.id), { reactions: { [k]: { e: same ? "" : emoji, n: user.displayName || user.name || user.email } } }, { merge: true });
};
/** Pati ang file sa storage ay binubura, para lumuwag. */
export const removeMessage = (thread, m) => Promise.all([
  ...(m.file?.path ? [quiet(deleteObject(ref(storage, m.file.path)))] : []),
  setDoc(doc(db, "chats", thread.id, "messages", m.id), { text: "", file: null, sticker: null, deleted: true }, { merge: true }),
  ...(thread.lastAt === m.at ? [setDoc(doc(db, "chats", thread.id), { lastText: "Message deleted" }, { merge: true })] : []),
]);

/** Maliit na kopya ng litrato na kasama mismo sa mensahe, para lumabas kahit mabagal ang signal. */
async function thumbnail(file) {
  if (!isImage(file)) return null;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, 320 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    return { thumb: c.toDataURL("image/jpeg", 0.6), w: c.width, h: c.height };
  } catch { return null; }
}
/** Stickers ng team: maliit na larawan sa mismong dokumento. Ang mensahe ay id lang ang laman.
    Ang inalis ay itinatago lang, para lumabas pa rin sa mga lumang mensahe. */
export const listenStickers = (cb, err) =>
  onSnapshot(query(collection(db, "chatStickers"), orderBy("at", "desc"), limit(300)), (s) => cb(rows(s)), err);
export const hideSticker = (id) => setDoc(doc(db, "chatStickers", id), { hidden: true }, { merge: true });
const asDataUrl = (blob) => new Promise((ok, bad) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = bad; f.readAsDataURL(blob); });
export async function addSticker(file, user) {
  if (!/^image\//.test(file.type)) throw new Error("Only pictures or GIFs.");
  let img;
  if (file.type === "image/gif") {                        // buo para gumalaw
    if (file.size > 400 * 1024) throw new Error("GIFs can be up to 400 KB.");
    img = await asDataUrl(file);
  } else {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { throw new Error("Can't open that picture."); }
    const k = Math.min(1, 256 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    img = c.toDataURL("image/webp", 0.85);
  }
  await setDoc(doc(collection(db, "chatStickers")), { at: Date.now(), by: me_(user.email), img });
}

/** Pangalan ayon sa oras para sa kuha ng camera. */
export function cameraName(file) {
  const d = new Date(), two = (n) => String(n).padStart(2, "0");
  return new File([file], `Photo ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.jpg`, { type: file.type || "image/jpeg" });
}
/** Mas maliit na litrato (1600px) para mabilis ipadala. Hindi ginagalaw ang GIF, DWG, PDF at maliliit na. */
export const canShrink = (file) => !!file && isImage(file) && !/gif$/i.test(file.type) && file.size > 400 * 1024;
async function shrink(file) {
  if (!canShrink(file)) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
    const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.75));
    if (blob && blob.size < file.size) return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
  } catch { /* ipadala ang orihinal */ }
  return file;
}
export async function uploadChatFile(threadId, file, onProgress) {
  const small = await thumbnail(file);
  const path = `clients/_chat/${threadId.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 100)}/${Date.now()}_${file.name.replace(/[\\/#?*[\]]/g, "_")}`;
  const target = ref(storage, path), meta = { contentType: file.type || "application/octet-stream", // laging "download" sa tamang pangalan:
    contentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}` };
  if (file.size < 1024 * 1024) await uploadBytes(target, file, meta);   // isang request lang: mas mabilis kaysa hinati-hati
  else {
    const task = uploadBytesResumable(target, file, meta);
    await new Promise((ok, bad) => task.on("state_changed", (x) => onProgress?.(Math.round((x.bytesTransferred / x.totalBytes) * 100)), bad, ok));
  }
  return { name: file.name, size: file.size, type: file.type || "", path, url: await getDownloadURL(target), ...(small || {}) };
}

// ── OUTBOX: sa likod nag-a-upload, kaya tuloy ang chat kahit lumipat ng usapan ──
let outbox = [];
const outSubs = new Set();
const setOutbox = (x) => { outbox = x; outSubs.forEach((f) => f(outbox)); };
const patchOut = (id, x) => setOutbox(outbox.map((i) => (i.id === id ? { ...i, ...x } : i)));
export const listenOutbox = (cb) => { outSubs.add(cb); cb(outbox); return () => outSubs.delete(cb); };
const dropOut = (id) => { const i = outbox.find((x) => x.id === id); if (i?.preview) URL.revokeObjectURL(i.preview); setOutbox(outbox.filter((x) => x.id !== id)); };
export const cancelOutbox = dropOut;
export async function runOutbox(id) {
  const i = outbox.find((x) => x.id === id);
  if (!i || i.busy) return;
  if (navigator.onLine === false) { patchOut(id, { error: "No internet. It will send when you are back online." }); return; }
  patchOut(id, { busy: true, error: "", pct: null });
  try {
    const small = i.original ? i.file : await shrink(i.file);
    patchOut(id, { size: small.size });
    const up = await uploadChatFile(i.thread.id, small, (pct) => patchOut(id, { pct }));
    sendMessage(i.thread, i.user, { text: i.text, file: up }, (e) => console.warn("chat:", e?.message || e));
    dropOut(id);
  } catch (e) { patchOut(id, { busy: false, error: `Not sent (${e?.code || e?.message || "error"}).` }); }
}
export function queueFile(thread, user, { text, file, original }) {
  const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  setOutbox([...outbox, { id, thread, user, text, file, original, name: file.name, size: file.size, preview: isImage(file) ? URL.createObjectURL(file) : "", pct: null, error: "", busy: false }]);
  runOutbox(id);
}
if (typeof window !== "undefined") {
  window.addEventListener("online", () => outbox.filter((i) => i.error).forEach((i) => runOutbox(i.id)));
  window.addEventListener("beforeunload", (e) => { if (outbox.length) { e.preventDefault(); e.returnValue = ""; } });
}

/** Huling `max` na mensahe ng bawat usapan ko, para sa search. */
export const loadForSearch = (threads, max = 500) =>
  Promise.all(threads.slice(0, 60).map(async (t) => (await getDocs(query(messages(t.id), orderBy("at", "desc"), limit(max)))).docs.map((d) => ({ ...d.data(), id: d.id, thread: t }))))
    .then((x) => x.flat().sort((a, b) => b.at - a.at));
