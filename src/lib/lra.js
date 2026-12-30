// src/lib/lra.js — mga planong ipinasa sa LRA (hiwalay sa DENR: CENRO at Region)
//   data.lra { filed, refNo, office, status, updated, deadline, approvedOn, log: [{date, note}] }
import { parseDay, remarkKind, STALE_DAYS } from "./denrMonitor";
import { resolveTrackerKey } from "./caseStatus";

const iso = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : "");
const day = (v) => iso(parseDay(v));
const gap = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);
export const inLra = (data) => !!data?.lra?.filed;
/** Sa LRA, titled property lang. Ang untitled (Tax Declaration) ay sa DENR: CENRO muna, tapos Region. */
export const isTitled = (data) => resolveTrackerKey(data) === "subdivision_approval_titled";
export const isUntitled = (data) => resolveTrackerKey(data) === "subdivision_approval_taxdec";
export const blankLra = (today) => ({ filed: today, refNo: "", office: "", status: "", deadline: "", approvedOn: "" });

/** Bagong laman ng case. form: { filed, refNo, office, status, deadline, approvedOn, date, note } */
export function applyLraUpdate(data, form) {
  const old = data?.lra || {}, first = !old.filed;
  const status = form.approvedOn ? "APPROVED" : form.status.trim();
  const text = [first && "Naipasa sa LRA", status !== (old.status || "") && status, form.note?.trim()].filter(Boolean).join(" · ");
  const date = form.approvedOn && form.approvedOn !== old.approvedOn ? form.approvedOn : first && !status && !form.note?.trim() ? form.filed : form.date;
  // Kasabay na nache-check ang Approval Tracker; may tatak na viaLra para maibalik kapag inalis sa LRA
  const steps = { ...(data?.trackerSteps || {}) };
  const mark = (id, d) => { const s = steps[id] || {}; if (!s.done || s.viaLra) steps[id] = { ...s, done: true, date: d, dateValue: d, viaLra: true }; };
  const clear = (id) => { if (steps[id]?.viaLra) steps[id] = undo(steps[id]); };
  mark("submitted", form.filed);
  if (form.approvedOn) { mark("monitoring", form.approvedOn); mark("approved", form.approvedOn); } else { clear("monitoring"); clear("approved"); }
  return { ...data, trackerSteps: steps, lra: {
    filed: form.filed, refNo: form.refNo.trim(), office: form.office.trim(), status, deadline: form.approvedOn ? "" : form.deadline, approvedOn: form.approvedOn,
    updated: [old.updated, date, form.filed].filter(Boolean).sort().pop(), log: text ? [...(old.log || []), { date, note: text }] : old.log || [],
  } };
}
const undo = ({ viaLra, date, dateValue, ...s }) => ({ ...s, done: false });
export function removeLra(data) {
  const steps = Object.fromEntries(Object.entries(data.trackerSteps || {}).map(([k, s]) => [k, s?.viaLra ? undo(s) : s]));
  return { ...data, trackerSteps: steps, lra: null };
}

export function checkLra(f, today) {
  if (!f.filed) return "Ilagay ang petsa ng pasa sa LRA.";
  if (f.filed > today || f.date > today || f.approvedOn > today) return "Hindi puwedeng lampas sa ngayong araw ang petsa ng pasa, update o approval.";
  if (!f.date) return "Ilagay ang petsa ng update.";
  if (f.date < f.filed || (f.approvedOn && f.approvedOn < f.filed)) return "Mas nauna ang petsa ng update kaysa sa petsa ng pasa.";
  return "";
}

export function lraItem(key, data, today) {
  const l = data?.lra;
  if (!l?.filed) return null;
  const kind = remarkKind(l.status), m = key.match(/^(.*?)\s+—\s+Lot\s+(.+)$/);
  const stage = l.approvedOn || kind === "approved" ? "approved" : kind === "action" ? "action" : "waiting";
  const days = gap(l.updated || l.filed, today), left = l.deadline ? gap(today, l.deadline) : null;
  return { key, name: m ? m[1].trim() : key.trim(), lot: data.lotNo || m?.[2] || "", refNo: l.refNo || "", office: l.office || "", status: l.status || "", location: data.propertyLocation || "",
    filed: l.filed, updated: l.updated || l.filed, approvedOn: l.approvedOn || "", stage, days, sinceFiled: gap(l.filed, today), left, stale: stage === "waiting" && days >= STALE_DAYS, note: (l.log || []).slice(-1)[0]?.note || "" };
}
export function buildLraSummary(caseStore, today) {
  const all = Object.entries(caseStore || {}).filter(([k]) => k.trim()).map(([k, d]) => lraItem(k, d, today)).filter(Boolean).sort((a, b) => b.days - a.days);
  const by = (f) => all.filter(f);
  return { total: all.length, action: by((x) => x.stage === "action").sort((a, b) => (a.left ?? 1e6) - (b.left ?? 1e6)), stale: by((x) => x.stale), waiting: by((x) => x.stage === "waiting" && !x.stale), approved: by((x) => x.stage === "approved").sort((a, b) => b.approvedOn.localeCompare(a.approvedOn)) };
}

/** Para sa calendar: mga nangyari na, deadline, at follow-up kapag 30 araw nang walang galaw. */
export function lraEvents(key, data) {
  const l = data?.lra; if (!l?.filed) return [];
  const it = lraItem(key, data, l.updated || l.filed), out = [];
  const add = (date, text, due = false) => { const d = day(date); if (d) out.push({ id: `${key}|${d}|LRA ${text}`, date: d, key, text: `LRA: ${text}`, due }); };
  (l.log || []).forEach((e) => add(e.date, e.note));
  if (!(l.log || []).some((e) => e.note?.startsWith("Naipasa sa LRA") && day(e.date) === day(l.filed))) add(l.filed, "Naipasa");
  if (it.stage === "approved") return out;
  if (l.deadline) add(l.deadline, "Deadline ng compliance", true);
  const d = parseDay(it.updated); d.setDate(d.getDate() + STALE_DAYS);
  add(iso(d), `I-follow up (${STALE_DAYS} araw nang walang galaw)`, true);
  return out;
}

const F = { filed: "petsa ng pasa", refNo: "Reference No.", office: "Office", status: "status", deadline: "deadline", approvedOn: "petsa ng approval" };
export function describeLra(before, after) {
  const a = before?.lra || {}, b = after?.lra || {};
  if (a.filed && !b.filed) return ["Inalis sa LRA Monitoring"];
  const out = Object.entries(F).filter(([k]) => (a[k] || "") !== (b[k] || "")).map(([k, n]) => `LRA ${n}: ${a[k] || "(blangko)"} → ${b[k] || "(blangko)"}`);
  if ((b.log || []).length > (a.log || []).length && !out.length) out.push(`LRA note: ${b.log[b.log.length - 1].note}`);
  return out;
}
export function lraUpdateText(key, before, after) {
  const changes = describeLra(before, after), l = after?.lra;
  if (!changes.length) return "";
  if (!l?.filed) return `📜 LRA update\n${key}\nInalis sa LRA Monitoring`;
  const note = l.log?.length > (before?.lra?.log?.length || 0) ? l.log[l.log.length - 1].note : "";
  return ["📜 LRA update", key, l.approvedOn ? `Approved na: ${l.approvedOn}` : `Status: ${l.status || "Naipasa na"}`, l.refNo && `Ref. No.: ${l.refNo}`, l.deadline && `Deadline: ${l.deadline}`, note && note !== l.status && `Note: ${note}`].filter(Boolean).join("\n");
}
