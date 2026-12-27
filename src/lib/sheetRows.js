// src/lib/sheetRows.js
// ─────────────────────────────────────────────────────────────────────────────
// Pagbasa ng "ALL SUBMITTED" sheet — IISANG lohika para sa:
//   • Import Excel (manual na pag-upload ng .xlsx)
//   • Google Sheet auto-sync (src/lib/sheetSync.js)
//
// Mga column:  A=FG/Trans ID  B=LOCATION  C=LOT NUMBER  D=DATE  E=CLAIMANT
//              F=CURRENT UNIT  G=CURRENT STATUS  H=CONTACT PERSON
//              I=UPDATED BY (opsyonal — para sa Activity Log)
// ─────────────────────────────────────────────────────────────────────────────

import { makeCaseKey, parseCaseKey } from "./caseStatus";

export const SHEET_NAME = "ALL SUBMITTED";

export const CASE_TYPES = [
  "Subdivision – Tax Declaration Only",
  "Subdivision – Titled Property",
  "Relocation Plan – Titled Property",
  "Relocation Plan – Not Titled (Tax Dec)",
  "Segregation",
  "Titling",
];

export const clean = (v) => (v === null || v === undefined ? "" : String(v).trim());

export const fmtDate = (v) => {
  if (!v) return "";
  if (v instanceof Date && !isNaN(v)) return v.toLocaleDateString("en-CA");
  const s = String(v).trim();
  const d = new Date(s);
  return isNaN(d) ? s : d.toLocaleDateString("en-CA");
};

// Trans ID: "125544.0" -> "125544" ; "---" -> ""
export const cleanTransId = (v) => {
  const s = clean(v);
  if (!s || /^-+$/.test(s)) return "";
  const n = Number(s);
  return Number.isFinite(n) ? String(Math.round(n)) : s;
};

// ── PAGTUTUGMA SA NAKA-ENCODE NA ────────────────────────────────────────────
// Hindi pinapansin ang laki ng titik, sobrang space, tuldok, gitling, at "Lot"
// para hindi magdoble ang mano-manong in-encode sa portal:
//   "JUAN DELA CRUZ" + "4410-B"  ≡  "Juan  Dela Cruz" + "Lot 4410 B"
export const looseName = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9Ñ]+/g, " ").trim();
export const looseLot = (s) =>
  String(s || "").toUpperCase().replace(/^\s*LOT\s*(NO\.?|#)?\s*/, "").replace(/[^A-Z0-9]+/g, "");
const looseKey = (name, lot) => `${looseName(name)}|${looseLot(lot)}`;

/**
 * Gumagawa ng tagahanap ng kaparehong case sa portal.
 * Ibinabalik ng tagahanap: { key } kung may iisang tugma, { key: null } kung wala,
 * o { key: null, ambiguous: [...] } kung 2+ ang posibleng tugma (hindi huhulaan).
 */
export function makeCaseMatcher(caseStore) {
  const index = new Map();
  for (const [k, d] of Object.entries(caseStore || {})) {
    if (!k || !k.trim()) continue;
    const { name, lot } = parseCaseKey(k);
    const lk = looseKey(name, lot || d?.lotNo);
    if (!index.has(lk)) index.set(lk, []);
    index.get(lk).push(k);
  }
  return (row) => {
    if (caseStore && caseStore[row.key]) return { key: row.key };
    const hits = index.get(looseKey(row.claimant, row.lot)) || [];
    if (hits.length === 1) return { key: hits[0] };
    if (hits.length > 1) return { key: null, ambiguous: hits };
    return { key: null };
  };
}

/** Mga hanay ng sheet (unang hanay = header) → listahan ng row, walang doble. */
export function parseSheetRows(aoa) {
  const out = [];
  const seen = new Set();
  const hasEditor = /^UPDATED\s*BY$/i.test(clean((aoa || [])[0]?.[8]));
  for (let i = 1; i < (aoa || []).length; i++) {
    const r = aoa[i] || [];
    const claimant = clean(r[4]);
    const lot = clean(r[2]);
    if (!claimant || !lot) continue;
    const key = makeCaseKey(claimant, lot);
    if (seen.has(key)) continue;              // doble sa loob mismo ng sheet
    seen.add(key);
    const statusRaw = clean(r[6]);
    out.push({
      key,
      transId: cleanTransId(r[0]),
      location: clean(r[1]),
      lot,
      date: fmtDate(r[3]),
      claimant,
      unit: clean(r[5]),
      statusRaw,
      isApproved: statusRaw.toUpperCase().startsWith("APPROVED"),
      contact: clean(r[7]),
      ...(hasEditor ? { updatedBy: clean(r[8]) } : {}),
    });
  }
  return out;
}

/** Bagong case mula sa isang row ng sheet. */
export function buildImportedCase(row, caseType = CASE_TYPES[0], source = "excel") {
  const steps = {
    survey_done:    { done: true },
    plan_made:      { done: true },
    reqs_collected: { done: true },
    submitted:      { done: true, date: row.date || "" },
    trans_id:       { done: !!row.transId, transId: row.transId || "" },
    monitoring:     { done: !!row.statusRaw, approvalRemarks: row.statusRaw || "" },
    approved:       row.isApproved ? { done: true, date: "" } : { done: false },
  };
  return {
    caseType,
    lotNo: row.lot,
    titleNo: "",
    agent: "",
    propertyLocation: row.location,
    contact: row.contact,
    email: "",
    ref: row.transId,
    overallStatus: row.isApproved ? "Approved" : (row.statusRaw || "Submitted sa Region"),
    progress: 0,
    remarks: [row.unit, row.statusRaw].filter(Boolean).join(" — "),
    currentLocation: row.unit || "DENR Region I",
    dateOfSurvey: "",
    dateOfSubmittal: row.date || "",
    missingItems: [],
    trackerSteps: steps,
    transId: row.transId || "",
    checklist: [
      { name: "Client Information Form", status: "Pending" },
      { name: "Property Documents", status: "Pending" },
      { name: "Valid IDs", status: "Pending" },
      { name: "Tax Declaration", status: "Pending" },
    ],
    folders: [],
    dateCreated: new Date().toLocaleDateString("en-PH"),
    importedFrom: `${source}:${SHEET_NAME}`,
    importedAt: new Date().toISOString(),
  };
}
