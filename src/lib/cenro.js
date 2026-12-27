// src/lib/cenro.js — nasa CENRO ba o nasa Region ang papeles, at ang mga requirement sa CENRO
//   data.denrAt     { level: "cenro" | "region", office, since }
//   data.surveyAuthority  { requested, received, no }  huling hakbang sa CENRO: kapag nakuha, sa Region na
//   data.cenroReqs  [{ name, requested: "YYYY-MM-DD", received: "YYYY-MM-DD", note }]

export const CENRO_REQS = ["Tax Declaration", "Barangay Certificate", "Court Certificate", "Inspection Report", "LRA Certificate"];

const day = (v) => (String(v || "").match(/^\d{4}-\d{2}-\d{2}/) || [""])[0];
const asDate = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const daysSince = (s, today = new Date()) =>
  (day(s) ? Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()) - asDate(day(s))) / 86400000) : null);
export const shortDate = (s) => (day(s) ? asDate(day(s)).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }) : "");

export const blankReqs = () => CENRO_REQS.map((name) => ({ name, requested: "", received: "", note: "" }));
export const reqsOf = (data) => (Array.isArray(data?.cenroReqs) && data.cenroReqs.length ? data.cenroReqs : blankReqs());

/** { total, done, waiting: [{name, days}], notYet: [name] } */
export function reqSummary(data, today = new Date()) {
  const list = reqsOf(data);
  return {
    total: list.length,
    done: list.filter((r) => day(r.received)).length,
    waiting: list.filter((r) => !day(r.received) && day(r.requested)).map((r) => ({ name: r.name, days: daysSince(r.requested, today) })).sort((a, b) => b.days - a.days),
    notYet: list.filter((r) => !day(r.received) && !day(r.requested)).map((r) => r.name),
  };
}

/** Ang inilagay ng staff ang masusunod, maliban kung may mas bagong galaw galing sa Sheet. */
export function whereIs(data) {
  const set = data?.denrAt, changed = day(data?.trackerSteps?.monitoring?.statusChangedAt);
  if (set?.level && !(set.since && changed > day(set.since))) return { level: set.level, office: set.office || "" };
  return { level: /\b(CENRO|PENRO)\b/i.test(String(data?.currentLocation || "")) ? "cenro" : "region", office: "" };
}

/** Error text, o "" kung ayos ang mga petsa. */
export function checkReqs(reqs, today) {
  const seen = new Set();
  for (const r of reqs) {
    const k = r.name.trim().toLowerCase();
    if (!k) return "May requirement na walang pangalan.";
    if (seen.has(k)) return `Doble ang ${r.name} sa listahan.`;
    seen.add(k);
    if (r.requested > today || r.received > today) return `${r.name}: hindi puwedeng lampas sa ngayong araw ang petsa.`;
    if (r.requested && r.received && r.received < r.requested) return `${r.name}: mas nauna ang petsa ng nakuha kaysa sa ni-request.`;
  }
  return "";
}

/** Bagong laman ng case kapag nag-update ang staff. */
export const SA_DONE = "SURVEY AUTHORITY DONE";
export function applyDenrUpdate(data, form) {
  // Tapos na ang Survey Authority → kusang lilipat sa Region
  if (form.level === "cenro" && form.sa?.received) {
    const { sa, reqs, office } = form;
    const out = applyDenrUpdate({ ...data, denrAt: data.denrAt || { level: "cenro", office, since: sa.received } },
      { level: "region", status: SA_DONE, date: sa.received, note: [sa.no && `SA No. ${sa.no}`, form.note].filter(Boolean).join(" · "), keepSubmitted: true });
    return { ...out, ...(reqs ? { cenroReqs: reqs } : {}), surveyAuthority: { ...sa, office: office || "" } };
  }
  const { level, office, status, date, note, reqs, sa, keepSubmitted } = form;
  const steps = data.trackerSteps || {}, mon = steps.monitoring || {}, sub = steps.submitted || {};
  const statusNew = status && status !== (mon.approvalRemarks || "");
  const moved = data.denrAt?.level !== level || (level === "cenro" && (data.denrAt?.office || "") !== (office || ""));
  const text = [moved && (level === "cenro" ? `nasa ${office || "CENRO"}` : "nasa Region"), statusNew && status, note].filter(Boolean).join(" · ");
  const log = Array.isArray(mon.monitoringLog) ? mon.monitoringLog : [];
  const next = { ...mon, ...(status ? { approvalRemarks: status, done: true } : {}), statusChangedAt: date };
  if (text) next.monitoringLog = [...log, { id: `up-${date}-${log.length + 1}`, date, note: text }];
  const out = { ...data, denrAt: { level, office: level === "cenro" ? office || "" : "", since: date }, trackerSteps: { ...steps, monitoring: next } };
  if (level === "cenro" && reqs) out.cenroReqs = reqs;
  if (level === "cenro" && sa) out.surveyAuthority = sa;
  // Lumipat sa Region = naipasa na
  if (!keepSubmitted && level === "region" && !sub.done) out.trackerSteps.submitted = { ...sub, done: true, date, dateValue: date };
  return out;
}
