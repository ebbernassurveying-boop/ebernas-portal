// src/lib/importStatus.js
// ─────────────────────────────────────────────────────────────────────────────
// Excel RE-IMPORT para sa mga case na naka-encode na.
//
// Ang Excel ("ALL SUBMITTED") ang ina-update ng staff. Kapag ini-import ulit,
// hindi na lang lalaktawan ang naka-encode na — kung nagbago ang CURRENT STATUS
// o CURRENT UNIT, ia-update ang case at itatala ang petsa ng pagbabago
// (statusChangedAt) + isang linya sa Monitoring History. Ito ang nagpapatakbo
// ng "X araw walang galaw" sa DENR Monitoring.
//
// Hindi ginagalaw: pangalan, lot, checklist, files, notes, at iba pang step.
// ─────────────────────────────────────────────────────────────────────────────

const norm = (v) => String(v || "").trim().replace(/\s+/g, " ").toUpperCase();

/**
 * @param existing  ang kasalukuyang case sa portal
 * @param row       { statusRaw, unit, transId, date, isApproved } galing Excel
 * @param today     "YYYY-MM-DD"
 * @returns { data, changes: string[] } o null kung walang nagbago
 */
export function statusUpdate(existing, row, today) {
  if (!existing || !row) return null;
  const steps = existing.trackerSteps || {};
  const mon = steps.monitoring || {};
  const sub = steps.submitted || {};

  const oldStatus = String(mon.approvalRemarks || "").trim();
  const newStatus = String(row.statusRaw || "").trim();
  const statusChanged = !!newStatus && norm(oldStatus) !== norm(newStatus);
  const unitChanged = !!row.unit && norm(existing.currentLocation) !== norm(row.unit);
  const fillTransId = !!row.transId && !steps.trans_id?.transId;
  const markSubmitted = !sub.done;
  const markApproved = !!row.isApproved && !steps.approved?.done;

  if (!statusChanged && !unitChanged && !fillTransId && !markSubmitted && !markApproved) return null;

  const changes = [];
  const log = Array.isArray(mon.monitoringLog) ? [...mon.monitoringLog] : [];
  const nextMon = { ...mon };
  if (statusChanged) {
    nextMon.approvalRemarks = newStatus;
    nextMon.done = true;
    changes.push(`${oldStatus || "—"} → ${newStatus}`);
  }
  if (unitChanged) changes.push(`nasa ${row.unit} na`);
  if (statusChanged || unitChanged) {
    nextMon.statusChangedAt = today;
    log.push({ id: `xl-${today}-${log.length + 1}`, date: today, note: `Sheet: ${changes.join(" · ")}` });
    nextMon.monitoringLog = log;
  }

  const nextSteps = { ...steps, monitoring: nextMon };
  if (markSubmitted) {
    nextSteps.submitted = { ...sub, done: true, date: sub.date || row.date || "" };
    changes.push("minarkahang naipasa");
  }
  if (fillTransId) {
    nextSteps.trans_id = { ...(steps.trans_id || {}), done: true, transId: row.transId };
    changes.push(`Trans ID ${row.transId}`);
  }
  if (markApproved) {
    nextSteps.approved = { ...(steps.approved || {}), done: true, date: today };
    if (!statusChanged) changes.push("APPROVED");
  }

  const data = { ...existing, trackerSteps: nextSteps };
  if (unitChanged) data.currentLocation = row.unit;
  if (fillTransId && !existing.transId) data.transId = row.transId;
  if (existing.importedFrom && (statusChanged || markApproved)) {
    data.overallStatus = row.isApproved ? "Approved" : newStatus;
  }
  return { data, changes };
}
