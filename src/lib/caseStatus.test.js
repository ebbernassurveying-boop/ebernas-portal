import { getPendingSince } from "./caseStatus";

const TODAY = new Date(2026, 9, 15); // Oct 15, 2026
const mk = (monitoring, submitted = {}) => ({ trackerSteps: { monitoring, submitted } });

test("getPendingSince — statusChangedAt muna, tapos remarksDate, history, submittal", () => {
  expect(getPendingSince(mk({ statusChangedAt: "2026-10-05", remarksDate: "2026-09-01" }), TODAY)).toEqual({ date: new Date(2026, 9, 5), days: 10 });
  expect(getPendingSince(mk({ remarksDate: "2026-10-01" }), TODAY).days).toBe(14);
  expect(getPendingSince(mk({ monitoringLog: [{ date: "2026-10-01" }, { date: "2026-10-12" }] }), TODAY).days).toBe(3);
  expect(getPendingSince(mk({}, { dateValue: "2026-10-14" }), TODAY).days).toBe(1);
});

test("getPendingSince — walang petsa → null; petsang darating pa → 0", () => {
  expect(getPendingSince({}, TODAY)).toBeNull();
  expect(getPendingSince(mk({ statusChangedAt: "2026-10-20" }), TODAY).days).toBe(0);
});
