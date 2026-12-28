// src/lib/activity.js
// ─────────────────────────────────────────────────────────────────────────────
// ACTIVITY LOG: ano ang nagbago sa isang case, sa salitang mababasa ng tao.
// Ang mismong pagsulat sa Firestore ay nasa firebase.js (saveCase / deleteCase),
// kaya lahat ng save sa portal ay nadadaanan. Walang Firebase dito, para madaling i-test.
// ─────────────────────────────────────────────────────────────────────────────
import { APPROVAL_STEPS, resolveTrackerKey } from "./caseStatus";
import { describeLra } from "./lra";

export const SOURCES = { portal: "Portal", sheet: "Google Sheet", excel: "Excel import" };
export const NO_NAME = "Walang pangalan";

const FIELD_LABELS = {
  caseType: "Uri ng survey", surveyCategory: "Kategorya", surveySubCategory: "Sub-kategorya",
  lotNo: "Lot No.", titleNo: "Title No.", agent: "Agent", propertyLocation: "Lokasyon",
  contact: "Contact", email: "Email", ref: "Reference", overallStatus: "Status ng case",
  remarks: "Remarks", currentLocation: "Unit", dateOfSurvey: "Petsa ng survey",
  dateOfSubmittal: "Petsa ng submittal", transId: "Trans ID", notes: "Notes",
};
const STEP_FIELDS = {
  approvalRemarks: "DENR status", transId: "Trans ID", pendingReason: "Dahilan ng pending",
  monitoringNotes: "Monitoring notes", dateValue: "petsa", date: "petsa",
};
// Kusang gumagalaw kasabay ng ibang pagbabago, kaya hindi na inuulit sa log
const SKIP = new Set(["progress", "updateLog", "importedAt", "importedFrom", "trackerSteps", "checklist", "files", "smsLog", "customSteps", "denrAt", "cenroReqs", "surveyAuthority", "lra"]);

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const blank = (v) => v === undefined || v === null || v === "";
const show = (v) => {
  if (blank(v)) return "(blangko)";
  if (typeof v === "object") return "(may laman)";
  const s = String(v).replace(/\s+/g, " ").trim();
  return s.length > 60 ? `${s.slice(0, 57)}...` : s;
};
const cleanLabel = (s) => String(s || "").replace(/^[^\p{L}\p{N}]+/u, "").trim();

function stepLabel(id, data) {
  const custom = Array.isArray(data?.customSteps) ? data.customSteps : [];
  const list = custom.length ? custom : APPROVAL_STEPS[resolveTrackerKey(data)] || [];
  const hit = list.find((s) => s.id === id) || Object.values(APPROVAL_STEPS).flat().find((s) => s.id === id);
  return cleanLabel(hit?.label) || id;
}

/** @returns {string[]} listahan ng pagbabago; [] kung walang nagbago */
export function describeCaseChanges(before, after) {
  if (!after) return [];
  if (!before) return ["Bagong case"];
  const out = [];

  const a = before.trackerSteps || {}, b = after.trackerSteps || {};
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[id] || {}, y = b[id] || {};
    if (same(x, y)) continue;
    const label = stepLabel(id, after);
    if (!!x.done !== !!y.done) out.push(y.done ? `Tapos na: ${label}` : `Ibinalik sa hindi pa tapos: ${label}`);
    for (const [f, name] of Object.entries(STEP_FIELDS)) {
      if (blank(x[f]) && blank(y[f])) continue;
      if (!same(x[f], y[f])) {
        const what = name === "petsa" ? `Petsa ng ${label}` : name;
        out.push(`${what}: ${show(x[f])} → ${show(y[f])}`);
      }
    }
    const xl = (x.monitoringLog || []).length, yl = (y.monitoringLog || []).length;
    if (yl > xl) out.push(`Monitoring note: ${show(y.monitoringLog[yl - 1]?.note)}`);
    else if (!same(x.monitoringLog, y.monitoringLog)) out.push("Binago ang Monitoring History");
  }

  const ca = before.checklist || [], cb = after.checklist || [];
  const byName = (list) => new Map(list.filter(Boolean).map((i) => [i.name, i]));
  const ma = byName(ca), mb = byName(cb);
  for (const [n, i] of mb) {
    const old = ma.get(n);
    if (!old) out.push(`Idinagdag sa checklist: ${show(n)}`);
    else {
      if (old.status !== i.status) out.push(`Checklist, ${show(n)}: ${show(old.status)} → ${show(i.status)}`);
      if (!same(old.remark || "", i.remark || "")) out.push(`Checklist remark, ${show(n)}: ${show(i.remark)}`);
    }
  }
  for (const n of ma.keys()) if (!mb.has(n)) out.push(`Inalis sa checklist: ${show(n)}`);

  if (Array.isArray(after.cenroReqs) && !same(before.cenroReqs, after.cenroReqs)) {
    const was = byName(before.cenroReqs || []), now = byName(after.cenroReqs);
    for (const [n, r] of now) {
      const old = was.get(n) || {};
      const c = [(old.requested || "") !== (r.requested || "") && (r.requested ? `ni-request ${r.requested}` : "inalis ang petsa ng request"),
        (old.received || "") !== (r.received || "") && (r.received ? `nakuha ${r.received}` : "inalis ang petsa nang nakuha"),
        (old.note || "") !== (r.note || "") && `note: ${show(r.note)}`].filter(Boolean);
      if (c.length) out.push(`${n}: ${c.join(", ")}`);
    }
    for (const n of was.keys()) if (!now.has(n)) out.push(`Inalis sa CENRO requirements: ${show(n)}`);
  }

  const s1 = before.surveyAuthority || {}, s2 = after.surveyAuthority || {};
  if ((s1.requested || "") !== (s2.requested || "")) out.push(s2.requested ? `Survey Authority: ni-request ${s2.requested}` : "Survey Authority: inalis ang petsa ng request");
  if ((s1.received || "") !== (s2.received || "")) out.push(s2.received ? `Survey Authority: tapos na ${s2.received}` : "Survey Authority: inalis ang petsa nang natapos");
  if ((s1.no || "") !== (s2.no || "")) out.push(`Survey Authority No.: ${show(s2.no)}`);

  out.push(...describeLra(before, after));

  const fileId = (f) => f?.path || f?.url || f?.name;
  const fa = before.files || [], fb = after.files || [];
  const ia = new Set(fa.map(fileId)), ib = new Set(fb.map(fileId));
  fb.filter((f) => !ia.has(fileId(f))).forEach((f) => out.push(`Nag-upload: ${show(f?.name)}`));
  fa.filter((f) => !ib.has(fileId(f))).forEach((f) => out.push(`Nagbura ng file: ${show(f?.name)}`));

  if ((after.smsLog || []).length > (before.smsLog || []).length) out.push(`Nag-text sa client (${show(after.smsLog[0]?.status)})`);
  if (!same(before.customSteps, after.customSteps)) out.push("Binago ang mga hakbang ng tracker");

  for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (SKIP.has(k)) continue;
    if (blank(before[k]) && blank(after[k])) continue;
    if (!same(before[k], after[k])) out.push(`${FIELD_LABELS[k] || k}: ${show(before[k])} → ${show(after[k])}`);
  }
  return out;
}

/** Buod kada tao: [{ name, total, portal, sheet, excel, cases, lastAt }], pinakamarami muna */
export function summarizeByPerson(entries) {
  const map = new Map();
  for (const e of entries || []) {
    const name = e.byName || NO_NAME;
    // Hindi sensitibo sa laki ng titik: "MARIS" at "Maris" ay iisang tao
    const id = name.trim().toLowerCase();
    if (!map.has(id)) map.set(id, { id, name, total: 0, portal: 0, sheet: 0, excel: 0, caseSet: new Set(), lastAt: 0 });
    const p = map.get(id);
    p.total += 1;
    if (p[e.source] !== undefined) p[e.source] += 1;
    p.caseSet.add(e.caseKey);
    p.lastAt = Math.max(p.lastAt, Number(e.at) || 0);
  }
  return [...map.values()]
    .map(({ caseSet, ...p }) => ({ ...p, cases: caseSet.size }))
    .sort((x, y) => y.total - x.total);
}
