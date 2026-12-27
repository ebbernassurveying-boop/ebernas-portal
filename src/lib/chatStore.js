// src/lib/chatStore.js — Messenger sa Firestore
//   chats/{id}               type, members, huling mensahe, reads
//   chats/{id}/messages/{}   ang mga mensahe
//   Storage: clients/_chat/{id}/...   mga file (kapareho ng folder ng ibang upload)
import { collection, doc, setDoc, getDocs, onSnapshot, query, where, orderBy, limit } from "firebase/firestore";
import { ref, uploadBytesResumable, getDownloadURL } from "firebase/storage";
import { db, storage } from "../firebase";
import { me_, safeKey, previewOf, isImage } from "./chat";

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
export function sendMessage(thread, user, { text = "", file = null }, onError) {
  const by = me_(user.email), at = Date.now(), byName = user.displayName || user.name || user.email;
  const m = { at, by, byName, text, ...(file ? { file } : {}) };
  const p = Promise.all([
    setDoc(doc(messages(thread.id)), m),
    setDoc(doc(db, "chats", thread.id), {
      type: thread.type, members: thread.members, ...(thread.title ? { title: thread.title } : {}), ...(thread.caseKey ? { caseKey: thread.caseKey } : {}),
      lastAt: at, lastBy: by, lastByName: byName, lastText: previewOf(m).slice(0, 140), reads: { [safeKey(by)]: at }, names: { [safeKey(by)]: byName },
    }, { merge: true }),
  ]);
  p.catch((e) => onError?.(e));
}
export const removeMessage = (thread, m) => Promise.all([
  setDoc(doc(db, "chats", thread.id, "messages", m.id), { text: "", file: null, deleted: true }, { merge: true }),
  ...(thread.lastAt === m.at ? [setDoc(doc(db, "chats", thread.id), { lastText: "Binura ang mensahe" }, { merge: true })] : []),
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
export async function uploadChatFile(threadId, file, onProgress) {
  const small = await thumbnail(file);
  const path = `clients/_chat/${threadId.replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 100)}/${Date.now()}_${file.name.replace(/[\\/#?*[\]]/g, "_")}`;
  const task = uploadBytesResumable(ref(storage, path), file);
  await new Promise((ok, bad) => task.on("state_changed", (s) => onProgress?.(Math.round((s.bytesTransferred / s.totalBytes) * 100)), bad, ok));
  return { name: file.name, size: file.size, type: file.type || "", path, url: await getDownloadURL(task.snapshot.ref), ...(small || {}) };
}

/** Huling `max` na mensahe ng bawat usapan ko, para sa search. */
export const loadForSearch = (threads, max = 500) =>
  Promise.all(threads.slice(0, 60).map(async (t) => (await getDocs(query(messages(t.id), orderBy("at", "desc"), limit(max)))).docs.map((d) => ({ ...d.data(), id: d.id, thread: t }))))
    .then((x) => x.flat().sort((a, b) => b.at - a.at));
