// src/lib/lotStore.js — saan naka-save ang Lot Map (Firestore)
//   lotMaps/{MUN}          pangalan ng munisipyo, bilang ng lote, bersyon
//   lotMapParts/{...}      mga hugis ng lote (naka-gzip); isang munisipyo lang ang kinukuha
//   lotMapIndex/{MUN}      listahan ng lot no. para sa "lahat ng munisipyo"
//   lotInfo/{...}          may-ari, tax dec, title. HIWALAY sa KMZ kaya hindi nabubura
//   lotOverlaps/{...}      status ng na-check na overlap
//   rtkJobs/{...}          nasukat sa field galing sa Reygun RTK (binabasa lang dito)
import { collection, doc, setDoc, getDoc, getDocs, deleteDoc, onSnapshot, query, where, orderBy, limit } from "firebase/firestore";
import { db, logActivity } from "../firebase";
import { packLots, unpackLots } from "./lotGeo";

const partId = (mun, v, i) => `${mun}__${v}__${i}`;
const rows = (snap) => snap.docs.map((d) => ({ ...d.data(), id: d.id }));
const LABELS = { owner: "May-ari", taxDecNo: "Tax Dec No.", titleNo: "Title No.", contact: "Contact", location: "Barangay", notes: "Notes", caseKey: "Case" };

export const firestoreLotStore = {
  listenRtk: (cb, err) => onSnapshot(query(collection(db, "rtkJobs"), orderBy("at", "desc"), limit(30)), (s) => cb(rows(s)), err),
  listenMaps: (cb, err) => onSnapshot(collection(db, "lotMaps"), (s) => cb(rows(s)), err),
  async loadLots(map) {
    const snaps = await Promise.all(Array.from({ length: map.parts }, (_, i) => getDoc(doc(db, "lotMapParts", partId(map.id, map.version, i)))));
    if (snaps.some((s) => !s.exists())) throw new Error("Kulang ang na-save na mapa. I-upload ulit ang KMZ.");
    return unpackLots(snaps.map((s) => s.data().d));
  },
  // Isinusulat muna ang buong bagong bersyon bago palitan ang luma, para hindi masira kapag naputol
  async saveMap(id, name, lots, old) {
    const parts = await packLots(lots), version = Date.now();
    for (let i = 0; i < parts.length; i++) await setDoc(doc(db, "lotMapParts", partId(id, version, i)), { d: parts[i] });
    await setDoc(doc(db, "lotMapIndex", id), { name, lots: JSON.stringify([...new Set(lots.map((l) => l.n).filter(Boolean))]) });
    await setDoc(doc(db, "lotMaps", id), { name, version, parts: parts.length, count: lots.length, updatedAt: version });
    logActivity(`Mapa: ${name}`, [`${old ? "Pinalitan" : "Bagong"} projection map: ${lots.length} lote`]);
    if (old) await Promise.all(Array.from({ length: old.parts }, (_, i) => deleteDoc(doc(db, "lotMapParts", partId(id, old.version, i))))).catch(() => {});
  },
  listenInfo: (mun, cb, err) => onSnapshot(query(collection(db, "lotInfo"), where("mun", "==", mun)), (s) => cb(rows(s)), err),
  async saveInfo(id, data, before, munName) {
    const changes = Object.keys(LABELS).filter((k) => (before?.[k] || "") !== (data[k] || ""))
      .map((k) => `${LABELS[k]}: ${before?.[k] || "(blangko)"} → ${data[k] || "(blangko)"}`);
    await setDoc(doc(db, "lotInfo", id), data);
    logActivity(`Mapa: ${munName}, Lot ${data.lotNo}`, changes);
  },
  listenReviews: (mun, cb, err) => onSnapshot(query(collection(db, "lotOverlaps"), where("mun", "==", mun)), (s) => cb(rows(s)), err),
  saveReview: (id, data) => setDoc(doc(db, "lotOverlaps", id), data),
  async searchData() {
    const [ix, info] = await Promise.all([getDocs(collection(db, "lotMapIndex")), getDocs(collection(db, "lotInfo"))]);
    return { index: rows(ix).map((r) => ({ id: r.id, name: r.name, lots: JSON.parse(r.lots) })), info: rows(info) };
  },
};
