// src/lib/denrCalendar.js — mga petsa ng DENR para sa calendar, galing mismo sa case.
// Hindi hiwalay na sine-save: kapag nag-update sa portal o sa Sheet, kusang nababago ang calendar.
import { parseDay, isOnProcess } from "./denrMonitor";
import { describeCaseChanges } from "./activity";
import { whereIs } from "./cenro";
import { lraEvents } from "./lra";

export const FOLLOW_UP_DAYS = { cenro: 15, region: 30 };   // walang galaw nang ganito katagal → paalala sa calendar
const iso = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : "");
const day = (v) => iso(parseDay(v));
const plus = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return iso(d); };
const latest = (list) => list.filter(Boolean).sort().pop() || "";

/** [{ id, date, key, text, due }]  due = may kailangang gawin sa araw na iyon */
export function denrEvents(caseStore) {
  const out = [];
  Object.entries(caseStore || {}).forEach(([key, data]) => {
    if (!key.trim() || !data) return;
    out.push(...lraEvents(key, data));
    const steps = data.trackerSteps || {}, mon = steps.monitoring || {}, sub = steps.submitted || {}, sa = data.surveyAuthority || {};
    const at = whereIs(data), inDenr = !!sub.done || !!data.denrAt || at.level === "cenro";
    if (!inDenr || data.lra?.filed) return;
    const approved = !!steps.approved?.done || /^approved/i.test(String(mon.approvalRemarks || "").trim());
    const add = (date, text, due = false) => { const d = day(date); if (d) out.push({ id: `${key}|${d}|${text}`, date: d, key, text, due }); };
    const log = Array.isArray(mon.monitoringLog) ? mon.monitoringLog : [];
    log.forEach((e) => e?.note && add(e.date, String(e.note).replace(/^Sheet:\s*/, "")));
    if (data.denrAt?.since && !log.some((e) => day(e?.date) === day(data.denrAt.since))) add(data.denrAt.since, at.level === "cenro" ? `nasa ${at.office || "CENRO"}` : "nasa Region");
    if (sub.done) add(sub.dateValue || sub.date || data.dateOfSubmittal, "Naipasa sa Region");
    if (steps.approved?.done) add(steps.approved.dateValue || steps.approved.date || steps.approved.doneAt, "Approved na");
    const reqs = [...(Array.isArray(data.cenroReqs) ? data.cenroReqs : []), ...(sa.requested || sa.received ? [{ ...sa, name: "Survey Authority" }] : [])];
    reqs.forEach((r) => {
      add(r.requested, `Ni-request: ${r.name}`); add(r.received, `Nakuha: ${r.name}`);
      if (!approved && at.level === "cenro" && day(r.requested) && !day(r.received)) add(plus(r.requested, FOLLOW_UP_DAYS.cenro), `I-follow up: ${r.name} (${FOLLOW_UP_DAYS.cenro} araw na mula nang ni-request)`, true);
    });
    if (approved) return;
    add(mon.resubmitDate, "Deadline ng re-submit", true);
    if (at.level === "region" && !isOnProcess(data)) {
      const last = latest([data.denrAt?.since, sub.dateValue || sub.date || data.dateOfSubmittal, mon.statusChangedAt, mon.remarksDate, ...log.map((e) => e?.date)].map(day));
      if (last) add(plus(last, FOLLOW_UP_DAYS.region), `I-follow up sa Region (${FOLLOW_UP_DAYS.region} araw nang walang galaw)`, true);
    }
  });
  const seen = new Set();
  return out.filter((e) => !seen.has(e.id) && seen.add(e.id)).sort((a, b) => a.date.localeCompare(b.date) || Number(b.due) - Number(a.due) || a.key.localeCompare(b.key));
}

/** Mensahe sa Messenger kapag may nag-update ng DENR sa portal; "" kung walang nagbago. */
export function denrUpdateText(key, before, after) {
  const a = whereIs(before), b = whereIs(after), changes = describeCaseChanges(before, after).filter((x) => !/^Petsa ng /.test(x));
  const moved = !before?.denrAt || a.level !== b.level || a.office !== b.office;
  if (!moved && !changes.length) return "";
  const status = after?.trackerSteps?.monitoring?.approvalRemarks;
  return ["🏛️ DENR update", key, `Nasa: ${b.level === "cenro" ? b.office || "CENRO" : "Region"}`, status && `Status: ${status}`, ...changes.filter((x) => !/^(DENR status|Monitoring note|Tapos na: .*[Mm]onitoring)/.test(x)).slice(0, 8).map((x) => `• ${x}`)].filter(Boolean).join("\n");
}
export const sheetDigest = (recent) => (recent.length ? ["🏛️ DENR updates mula sa Google Sheet", ...recent.slice(0, 10).map((x) => `• ${x}`), recent.length > 10 && `at ${recent.length - 10} pa. Tingnan sa DENR Monitoring.`].filter(Boolean).join("\n") : "");
