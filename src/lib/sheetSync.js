// src/lib/sheetSync.js
// ─────────────────────────────────────────────────────────────────────────────
// AUTO-SYNC: Google Sheet ("ALL SUBMITTED") → portal
//
// • Tumatakbo pagbukas ng portal at kada SYNC_EVERY_MIN minuto habang bukas.
// • Isa lang ang nagsi-sync kahit maraming nakabukas na portal (lock sa
//   Firestore: meta/sheetSync).
// • Bago sumulat, kinukuha muna ang pinakabagong kopya ng case sa SERVER —
//   para walang matabunang edit ng ibang staff, at walang dobleng case.
// • Ang Sheet ang masusunod sa STATUS / UNIT. Hindi ginagalaw ang checklist,
//   files, notes at iba pa (tingnan ang importStatus.js).
// ─────────────────────────────────────────────────────────────────────────────

import { doc, getDocFromServer, runTransaction, setDoc } from "firebase/firestore";
import { db, saveCase } from "../firebase";
import { parseSheetRows, buildImportedCase, makeCaseMatcher, CASE_TYPES } from "./sheetRows";
import { statusUpdate } from "./importStatus";
import { API_BASE } from "./apiBase";

export const SYNC_EVERY_MIN = 10;
export const metaRef = () => doc(db, "meta", "sheetSync");

const todayISO = () => new Date().toLocaleDateString("en-CA");

/**
 * Alin ang ia-update, alin ang bago, at alin ang hindi sigurado — batay sa portal.
 * updates: [{ key, row }]  (key = ang case na nasa portal, kahit iba ang sulat)
 */
export function planSync(rows, caseStore, today = todayISO()) {
  const match = makeCaseMatcher(caseStore);
  const updates = [];
  const added = [];
  const ambiguous = [];
  for (const row of rows) {
    const m = match(row);
    if (m.key) {
      if (statusUpdate(caseStore[m.key], row, today)) updates.push({ key: m.key, row });
    } else if (m.ambiguous) {
      ambiguous.push({ row, matches: m.ambiguous });
    } else {
      added.push(row);
    }
  }
  return { updates, added, ambiguous };
}

async function claimLock(by, force) {
  const now = Date.now();
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(metaRef());
    const started = snap.exists() ? Number(snap.data().startedAt || 0) : 0;
    const minGap = force ? 30 * 1000 : (SYNC_EVERY_MIN - 1) * 60 * 1000;
    if (now - started < minGap) return false;
    tx.set(metaRef(), { startedAt: now, startedBy: by }, { merge: true });
    return true;
  });
}

async function inChunks(list, size, fn) {
  for (let i = 0; i < list.length; i += size) {
    await Promise.all(list.slice(i, i + size).map(fn));
  }
}

/**
 * @returns {Promise<{skipped?:string, updated?:number, added?:number, failed?:number, rows?:number}>}
 */
export async function runSheetSync(caseStore, { by = "", force = false } = {}) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { skipped: "offline" };
  if (!(await claimLock(by, force))) return { skipped: "recent" };

  try {
    const res = await fetch(`${API_BASE}/api/sheet-sync`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

    const rows = parseSheetRows(data.rows);
    if (!rows.length) throw new Error("Walang nabasang row sa \"ALL SUBMITTED\" (Claimant + Lot Number).");

    const today = todayISO();
    const plan = planSync(rows, caseStore, today);
    let updated = 0, added = 0, failed = 0;
    const recent = [];

    await inChunks(plan.updates, 8, async ({ key, row }) => {
      try {
        const fresh = await getDocFromServer(doc(db, "cases", key));
        if (!fresh.exists()) return;
        const u = statusUpdate(fresh.data(), row, today);
        if (!u) return;                                   // naunahan na ng iba
        await saveCase(key, u.data, { source: "sheet", byName: row.updatedBy || "", changes: u.changes });
        updated++;
        recent.push(`${key}: ${u.changes.join(" · ")}`);
      } catch { failed++; }
    });

    await inChunks(plan.added, 8, async (row) => {
      try {
        const fresh = await getDocFromServer(doc(db, "cases", row.key));
        if (fresh.exists()) return;                        // meron na pala
        await saveCase(row.key, buildImportedCase(row, CASE_TYPES[0], "gsheet"), { source: "sheet", byName: row.updatedBy || "", changes: ["Bagong case"] });
        added++;
        recent.push(`${row.key}: bago`);
      } catch { failed++; }
    });

    // Hindi sigurado (2+ ang posibleng tugma) — hindi ginalaw, para tingnan ng tao
    const unsure = plan.ambiguous.map(({ row, matches }) => `${row.key} ↔ ${matches.join(" / ")}`);

    await setDoc(metaRef(), {
      lastRunAt: Date.now(), lastBy: by, rows: rows.length,
      updated, added, failed, error: "",
      recent: recent.slice(0, 20),
      unsure: unsure.slice(0, 20), unsureCount: unsure.length,
    }, { merge: true });
    return { updated, added, failed, rows: rows.length, recent };
  } catch (e) {
    const msg = String(e?.message || e);
    await setDoc(metaRef(), { lastRunAt: Date.now(), lastBy: by, error: msg }, { merge: true }).catch(() => {});
    throw e;
  }
}
