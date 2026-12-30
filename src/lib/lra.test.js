import { applyLraUpdate, buildLraSummary, checkLra, lraEvents, lraUpdateText, describeLra, removeLra, blankLra } from "./lra";
import { denrEvents } from "./denrCalendar";
import { buildDenrSummary } from "./denrMonitor";
const K = "Ana Cruz — Lot 12", T = "2026-12-28";
const f = (x) => ({ ...blankLra("2026-11-01"), date: "2026-11-01", note: "", ...x });
const one = applyLraUpdate({ trackerSteps: {} }, f({ refNo: " A-1 " }));
test("pasa sa LRA: walang galaw 30+ araw, at hindi napapasama sa DENR", () => {
  const s = buildLraSummary({ [K]: one, "B — Lot 1": {} }, T);
  expect([s.total, s.stale.length, s.action.length]).toEqual([1, 1, 0]); expect(s.stale[0]).toMatchObject({ name: "Ana Cruz", lot: "12", refNo: "A-1", days: 57 });
  expect(buildDenrSummary({ [K]: one }).total).toBe(0);
});
test("may kulang, tapos approved", () => {
  const c = applyLraUpdate(one, f({ status: "FOR COMPLIANCE", date: "2026-12-20", deadline: "2027-01-10" }));
  expect(buildLraSummary({ [K]: c }, T).action[0]).toMatchObject({ days: 8, left: 13 });
  expect(denrEvents({ [K]: c }).filter((e) => e.due).map((e) => e.date)).toEqual(["2027-01-10", "2027-01-19"]);
  const a = applyLraUpdate(c, f({ status: "FOR COMPLIANCE", date: T, deadline: "2027-01-10", approvedOn: "2026-12-27" }));
  expect(buildLraSummary({ [K]: a }, T).approved).toHaveLength(1); expect(lraEvents(K, a).some((e) => e.due)).toBe(false); expect(lraUpdateText(K, c, a)).toContain("Approved na: 2026-12-27");
});
test("walang nagbago = walang mensahe; at pag-check ng petsa", () => {
  expect(lraUpdateText(K, one, applyLraUpdate(one, f({ refNo: "A-1" })))).toBe("");
  expect(checkLra(f({ filed: "" }), T)).toContain("petsa ng pasa"); expect(checkLra(f({ date: "2027-01-01" }), T)).toContain("lampas"); expect(checkLra(f({ date: "2026-10-01" }), T)).toContain("Mas nauna"); expect(checkLra(f({}), T)).toBe("");
  expect(describeLra(one, removeLra(one))).toEqual(["Inalis sa LRA Monitoring"]);
});
test("tracker: kasabay na nache-check, at naibabalik kapag inalis", () => {
  const base = { caseType: "Subdivision – Titled Property", trackerSteps: { survey_done: { done: true } } };
  const a = applyLraUpdate(base, f({ approvedOn: "2026-12-01" }));
  expect(["submitted", "monitoring", "approved"].map((k) => a.trackerSteps[k].done)).toEqual([true, true, true]);
  const back = applyLraUpdate(a, f({ status: "FOR COMPLIANCE", date: "2026-12-05" })); expect(back.trackerSteps.approved.done).toBe(false); expect(back.trackerSteps.submitted.done).toBe(true);
  const gone = removeLra(a); expect(gone.trackerSteps.submitted.done).toBe(false); expect(gone.trackerSteps.survey_done.done).toBe(true); expect(buildDenrSummary({ [K]: gone }).total).toBe(0);
  expect(buildDenrSummary({ [K]: a }).total).toBe(0);
});
