import { whereIs, applyDenrUpdate, reqSummary, blankReqs, checkReqs } from "./cenro";
import { buildDenrSummary, lastUpdateOf } from "./denrMonitor";
import { describeCaseChanges } from "./activity";
const today = new Date(2026, 11, 27);
const reqs = blankReqs();
reqs[0] = { ...reqs[0], requested: "2026-12-01", received: "2026-12-10" };
reqs[1] = { ...reqs[1], requested: "2026-12-15" };

test("bilang ng nakuha, hinihintay at hindi pa nire-request", () => {
  expect(reqSummary({ cenroReqs: reqs }, today)).toEqual({ total: 5, done: 1, waiting: [{ name: "Barangay Certificate", days: 12 }], notYet: ["Court Certificate", "Inspection Report", "LRA Certificate"] });
  expect(reqSummary({}).total).toBe(5);
});
test("nasa CENRO: kasama sa monitoring kahit hindi pa naipapasa sa Region", () => {
  const c = applyDenrUpdate({}, { level: "cenro", office: "CENRO Alaminos", status: "", date: "2026-12-15", reqs });
  expect(whereIs(c)).toEqual({ level: "cenro", office: "CENRO Alaminos" });
  const s = buildDenrSummary({ "Ana — Lot 7": c }, today);
  expect(s.waiting[0]).toMatchObject({ level: "cenro", daysSinceUpdate: 12 });
  expect(lastUpdateOf({ cenroReqs: [{ name: "x", requested: "2026-12-20" }] })).toEqual(new Date(2026, 11, 20));
});
test("lumipat sa Region: minamarkahang naipasa kaya hindi nawawala sa listahan", () => {
  const c = applyDenrUpdate({}, { level: "cenro", office: "", date: "2026-12-10", reqs });
  const r = applyDenrUpdate(c, { level: "region", status: "RECEIVED", date: "2026-12-20" });
  expect(r.trackerSteps.submitted).toMatchObject({ done: true, date: "2026-12-20" });
  expect(r.cenroReqs).toEqual(reqs);
  expect(buildDenrSummary({ a: r }, today).waiting[0].level).toBe("region");
});
test("mas bagong galaw sa Sheet ang masusunod", () => {
  const c = applyDenrUpdate({ currentLocation: "LES" }, { level: "cenro", office: "", date: "2026-12-10", reqs });
  c.trackerSteps.monitoring.statusChangedAt = "2026-12-26";
  expect(whereIs(c).level).toBe("region");
});
test("tsek ng petsa", () => {
  expect(checkReqs(reqs, "2026-12-27")).toBe("");
  expect(checkReqs([{ name: "A", requested: "2026-12-10", received: "2026-12-01" }], "2026-12-27")).toMatch(/mas nauna/);
  expect(checkReqs([{ name: "A", requested: "2027-01-01", received: "" }], "2026-12-27")).toMatch(/lampas/);
  expect(checkReqs([{ name: "A" }, { name: "a " }].map((r) => ({ requested: "", received: "", ...r })), "2026-12-27")).toMatch(/Doble/);
});
test("nasa Activity Log ang bawat requirement", () => {
  const next = reqs.map((r, i) => (i === 1 ? { ...r, received: "2026-12-27" } : i === 2 ? { ...r, requested: "2026-12-26" } : r));
  expect(describeCaseChanges({ cenroReqs: reqs }, { cenroReqs: next })).toEqual(["Barangay Certificate: nakuha 2026-12-27", "Court Certificate: ni-request 2026-12-26"]);
});

test("tapos na ang Survey Authority: kusang lilipat sa Region, hindi pa minamarkahang naipasa", () => {
  const c = applyDenrUpdate({}, { level: "cenro", office: "CENRO Alaminos", status: "FOR INSPECTION", date: "2026-12-10", reqs, sa: { requested: "2026-12-10", received: "", no: "" } });
  expect(whereIs(c).level).toBe("cenro");
  const r = applyDenrUpdate(c, { level: "cenro", office: "CENRO Alaminos", status: "FOR INSPECTION", date: "2026-12-27", note: "", reqs, sa: { requested: "2026-12-10", received: "2026-12-22", no: "15" } });
  expect(whereIs(r).level).toBe("region");
  expect(r.trackerSteps.submitted).toBeUndefined();
  expect(r.surveyAuthority).toMatchObject({ received: "2026-12-22", no: "15", office: "CENRO Alaminos" });
  expect(r.cenroReqs).toEqual(reqs);
  expect(buildDenrSummary({ a: r }, today).waiting[0]).toMatchObject({ level: "region", toSubmit: true, daysSinceUpdate: 5, remark: "SURVEY AUTHORITY DONE" });
  expect(describeCaseChanges(c, r)).toContain("Survey Authority: tapos na 2026-12-22");
});
