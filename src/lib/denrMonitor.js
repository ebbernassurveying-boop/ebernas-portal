// src/lib/denrMonitor.js
// ─────────────────────────────────────────────────────────────────────────────
// DENR MONITORING — alin sa mga naipasa sa Region ang kailangang bantayan.
//
// Kasama lang ang case na nasa CENRO o DONE na ang step na "Submitted sa Region",
// maliban kung "On Process" pa ito sa Region (tingnan ang isOnProcess).
// Apat na grupo:
//   action   → may kailangang gawin ang opisina (Pending / For Compliance /
//              For Resubmission / kulang ang requirements / ibinalik)
//   waiting  → nasa DENR, naghihintay ng aksyon nila
//   stale    → naghihintay pero 30+ araw nang walang galaw
//   approved → tapos na
//
// "Walang galaw" = ilang araw mula sa pinakahuling pagbabago: petsa ng pasa,
// petsa ng remark, entry sa history, o kung kailan huling nagbago ang status
// (statusChangedAt — awtomatikong itinatala ng portal at ng Excel re-import).
//
// Kayang basahin ang dalawang klase ng status:
//   • ang dropdown sa portal ("Pending", "For Compliance", "Resubmitted"...)
//   • ang raw na status galing sa Excel import (hal. "FOR COMPLIANCE",
//     "RETURNED - LACKING DOCS", "FOR SIGNATURE OF RTD")
// ─────────────────────────────────────────────────────────────────────────────

import { whereIs, reqSummary } from "./cenro";

export const STALE_DAYS = 30;     // ilang araw na walang update bago i-flag
export const DUE_SOON_DAYS = 7;   // ilang araw bago ang re-submit date para i-flag
export const RECENT_APPROVED_DAYS = 30; // "bagong approved" kung nasa loob ng ilang araw

const ACTION_WORDS = /PENDING|COMPLIANCE|COMPLY|RESUBMISSION|RE-SUBMISSION|LACK|KULANG|RETURN|DEFICIEN|DISAPPROV|REJECT|DENIED|CORRECT|REVIS|INCOMPLETE/;

/** Uri ng remark: "approved" | "resubmitted" | "action" | "waiting" | "none" */
export function remarkKind(remark) {
  const r = String(remark || "").trim().toUpperCase();
  if (!r) return "none";
  if (r.startsWith("APPROVED")) return "approved";
  if (/RE-?SUBMITTED/.test(r)) return "resubmitted";
  if (ACTION_WORDS.test(r)) return "action";
  return "waiting";
}

/** "2026-04-02", "2026-04-02T..." o "4/2/2026" (en-PH) → Date sa hatinggabi, o null. */
export function parseDay(v) {
  if (!v) return null;
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return new Date(+m[3], +m[1] - 1, +m[2]);
  return null;
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const daysBetween = (a, b) => Math.round((startOfDay(b) - startOfDay(a)) / 86400000);
const latest = (dates) => dates.filter(Boolean).reduce((a, b) => (!a || b > a ? b : a), null);

const parseCaseKey = (key) => {
  const m = (key || "").match(/^(.*?)\s+—\s+Lot\s+(.+)$/);
  return m ? { name: m[1].trim(), lot: m[2].trim() } : { name: (key || "").trim(), lot: "" };
};

const reqDays = (data) => [...(Array.isArray(data?.cenroReqs) ? data.cenroReqs : []), data?.surveyAuthority].flatMap((r) => [parseDay(r?.requested), parseDay(r?.received)]);

/** Petsa ng huling galaw ng kahit anong case (para sa listahan sa Overview). */
export function lastUpdateOf(data) {
  const steps = data?.trackerSteps || {}, dates = [parseDay(data?.dateOfSubmittal), parseDay(data?.denrAt?.since), parseDay(data?.lra?.updated), ...reqDays(data)];
  Object.values(steps).forEach((s) => { if (s && typeof s === "object") dates.push(parseDay(s.doneAt), parseDay(s.dateValue), parseDay(s.date), parseDay(s.remarksDate), parseDay(s.statusChangedAt)); });
  (Array.isArray(steps.monitoring?.monitoringLog) ? steps.monitoring.monitoringLog : []).forEach((e) => dates.push(parseDay(e?.date)));
  const u = Array.isArray(data?.updateLog) && data.updateLog[0]?.updatedAt ? new Date(data.updateLog[0].updatedAt) : null;
  if (u && !isNaN(u)) dates.push(startOfDay(u));
  const now = new Date();
  return latest(dates.filter((d) => d && d <= now));      // hindi galaw ang petsang darating pa
}
export const daysAgo = (d, today = new Date()) => (d ? daysBetween(d, today) : null);

/** "On Process" (kahit "on-process" / "ON PROCESS") */
export function isOnProcessStatus(status) {
  return /^on[\s-]*process$/i.test(String(status || "").trim());
}

/**
 * "On Process" pa sa Region → hindi pa dapat bantayan sa DENR.
 * Ang Monitoring status ang masusunod; ang Overall Status ay kapag wala pang Monitoring status.
 * Hindi kasama ang nasa CENRO (may mga requirement na binabantayan doon) at ang approved na.
 */
export function isOnProcess(data) {
  const steps = data?.trackerSteps || {};
  if (steps.approved?.done || whereIs(data).level === "cenro") return false;
  return isOnProcessStatus(String(steps.monitoring?.approvalRemarks || "").trim() || data?.overallStatus);
}

/** Naipasa na ba sa DENR (CENRO o Region), kahit hindi pa binabantayan dahil "On Process"? */
export function inDenr(data) {
  if (data?.lra?.filed) return false;                      // nasa LRA, hindi sa DENR
  return !!data?.trackerSteps?.submitted?.done || !!data?.denrAt || whereIs(data).level === "cenro";
}

/** Isang case → monitoring item, o null kung wala pa sa DENR (CENRO o Region). */
export function denrItem(key, data, today = new Date()) {
  const steps = data?.trackerSteps || {};
  const sub = steps.submitted || {};
  const at = whereIs(data);
  if (!inDenr(data) || isOnProcess(data)) return null;

  const mon = steps.monitoring || {};
  const remark = String(mon.approvalRemarks || "").trim();
  const kind = remarkKind(remark);
  const reason = String(mon.pendingReason || "").trim();
  const hasAnyReason = Object.values(steps).some(
    (s) => s && typeof s.pendingReason === "string" && s.pendingReason.trim()
  );

  let stage;
  if (steps.approved?.done || kind === "approved") stage = "approved";
  else if (kind === "action") stage = "action";
  else if (kind === "resubmitted") stage = "waiting";
  else if (hasAnyReason) stage = "action";
  else stage = "waiting";

  const submittedOn =
    parseDay(sub.dateValue) || parseDay(sub.date) || parseDay(data.dateOfSubmittal) || parseDay(sub.doneAt);
  const logDates = (Array.isArray(mon.monitoringLog) ? mon.monitoringLog : []).map((e) => parseDay(e?.date));
  const reqDates = at.level === "cenro" ? reqDays(data) : [];
  const lastUpdate = latest([...reqDates, submittedOn, parseDay(mon.remarksDate), parseDay(mon.statusChangedAt), ...logDates]);
  const resubmitOn = parseDay(mon.resubmitDate);
  const approvedOn = parseDay(steps.approved?.dateValue) || parseDay(steps.approved?.date) || parseDay(steps.approved?.doneAt);

  const daysSinceUpdate = lastUpdate ? daysBetween(lastUpdate, today) : null;
  const daysToResubmit = resubmitOn ? daysBetween(today, resubmitOn) : null;

  const { name, lot } = parseCaseKey(key);
  return {
    key,
    level: at.level,
    office: at.office,
    reqs: at.level === "cenro" ? reqSummary(data, today) : null,
    sa: data.surveyAuthority || null,
    toSubmit: at.level === "region" && !sub.done,
    name,
    lot: data.lotNo || lot,
    transId: steps.trans_id?.transId || data.transId || "",
    location: data.propertyLocation || "",
    unit: data.currentLocation || "",
    agent: data.agent || "",
    remark,
    reason,
    notes: String(mon.monitoringNotes || "").trim(),
    stage,
    submittedOn,
    lastUpdate,
    approvedOn,
    resubmitOn,
    daysSinceSubmit: submittedOn ? daysBetween(submittedOn, today) : null,
    daysSinceUpdate,
    daysToResubmit,
    overdue: stage === "action" && daysToResubmit !== null && daysToResubmit < 0,
    dueSoon: stage === "action" && daysToResubmit !== null && daysToResubmit >= 0 && daysToResubmit <= DUE_SOON_DAYS,
    stale: stage === "waiting" && daysSinceUpdate !== null && daysSinceUpdate >= STALE_DAYS,
  };
}

/** Lahat ng case → mga grupo, naka-ayos ayon sa kung alin ang dapat unahin. */
export function buildDenrSummary(caseStore, today = new Date()) {
  const items = Object.entries(caseStore || {})
    .filter(([k]) => k && k.trim())
    .map(([k, d]) => denrItem(k, d, today))
    .filter(Boolean);

  const byAge = (a, b) => (b.daysSinceUpdate ?? -1) - (a.daysSinceUpdate ?? -1);
  const actionRank = (x) => (x.overdue ? 0 : x.dueSoon ? 1 : 2);

  const action = items
    .filter((x) => x.stage === "action")
    .sort((a, b) => actionRank(a) - actionRank(b) || byAge(a, b));
  const waiting = items.filter((x) => x.stage === "waiting").sort(byAge);
  const stale = waiting.filter((x) => x.stale);
  const inProgress = waiting.filter((x) => !x.stale);
  const approved = items
    .filter((x) => x.stage === "approved")
    .sort((a, b) => (b.approvedOn || 0) - (a.approvedOn || 0));
  const isRecent = (x) => x.approvedOn && daysBetween(x.approvedOn, today) <= RECENT_APPROVED_DAYS;
  const recentApproved = approved.filter(isRecent);
  const olderApproved = approved.filter((x) => !isRecent(x));

  return {
    action,
    waiting,
    stale,
    inProgress,
    approved,
    recentApproved,
    olderApproved,
    total: items.length,
    overdue: action.filter((x) => x.overdue).length,
  };
}
