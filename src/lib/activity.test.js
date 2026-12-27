import { describeCaseChanges, summarizeByPerson } from "./activity";

const base = {
  caseType: "Subdivision – Titled Property", currentLocation: "LES",
  checklist: [{ name: "Valid IDs", status: "Pending" }],
  trackerSteps: { survey_done: { done: true }, monitoring: { approvalRemarks: "FOR COMPLIANCE" } },
};

test("walang nagbago → walang tala (kaya hindi doble kahit 2x i-save)", () => {
  expect(describeCaseChanges(base, { ...base })).toEqual([]);
  expect(describeCaseChanges(base, { ...base, progress: 50, updateLog: [1] })).toEqual([]);
});

test("bagong case", () => {
  expect(describeCaseChanges(undefined, base)).toEqual(["Bagong case"]);
});

test("DENR status, step at unit", () => {
  const next = { ...base, currentLocation: "RECORDS", trackerSteps: { ...base.trackerSteps, submitted: { done: true }, monitoring: { approvalRemarks: "FOR SIGNATURE" } } };
  const c = describeCaseChanges(base, next);
  expect(c).toContain("DENR status: FOR COMPLIANCE → FOR SIGNATURE");
  expect(c).toContain("Tapos na: Submitted sa Region");
  expect(c).toContain("Unit: LES → RECORDS");
  expect(c).toHaveLength(3);
});

test("checklist at files", () => {
  const next = { ...base, checklist: [{ name: "Valid IDs", status: "Completed" }, { name: "Plan", status: "Pending" }], files: [{ name: "lot12.pdf", path: "a" }] };
  expect(describeCaseChanges(base, next)).toEqual([
    "Checklist, Valid IDs: Pending → Completed", "Idinagdag sa checklist: Plan", "Nag-upload: lot12.pdf",
  ]);
});

test("buod kada tao: pinagsasama ang MARIS at Maris", () => {
  const s = summarizeByPerson([
    { byName: "Maris", source: "sheet", caseKey: "A", at: 1 },
    { byName: "MARIS", source: "portal", caseKey: "A", at: 5 },
    { byName: "Jolina", source: "sheet", caseKey: "B", at: 2 },
    { byName: "", source: "sheet", caseKey: "C", at: 3 },
  ]);
  expect(s[0]).toMatchObject({ name: "Maris", total: 2, portal: 1, sheet: 1, cases: 1, lastAt: 5 });
  expect(s.map((p) => p.name)).toContain("Walang pangalan");
});
