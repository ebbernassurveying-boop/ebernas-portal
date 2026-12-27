import { statusUpdate } from "./importStatus";

const T = "2026-10-17";
const existing = (mon = {}, extra = {}) => ({
  lotNo: "77",
  currentLocation: "LES",
  checklist: [{ name: "Valid IDs", status: "Complete" }],
  trackerSteps: {
    survey_done: { done: true },
    submitted: { done: true, date: "2026-05-01" },
    trans_id: { done: true, transId: "125544" },
    monitoring: { approvalRemarks: "FOR COMPLIANCE", monitoringNotes: "tinawagan", ...mon },
    approved: { done: false },
  },
  ...extra,
});
const row = (o = {}) => ({ statusRaw: "FOR COMPLIANCE", unit: "LES", transId: "125544", date: "2026-05-01", isApproved: false, ...o });

test("walang nagbago → null (iba lang ang laki ng titik)", () => {
  expect(statusUpdate(existing(), row({ statusRaw: "for compliance " }), T)).toBeNull();
});

test("nagbago ang status → update + petsa + history, buo pa rin ang iba", () => {
  const r = statusUpdate(existing(), row({ statusRaw: "FOR SIGNATURE OF RTD" }), T);
  const mon = r.data.trackerSteps.monitoring;
  expect(mon.approvalRemarks).toBe("FOR SIGNATURE OF RTD");
  expect(mon.statusChangedAt).toBe(T);
  expect(mon.monitoringNotes).toBe("tinawagan");
  expect(mon.monitoringLog).toEqual([{ id: "xl-2026-10-17-1", date: T, note: "Sheet: FOR COMPLIANCE → FOR SIGNATURE OF RTD" }]);
  expect(r.data.checklist).toEqual(existing().checklist);
  expect(r.changes).toEqual(["FOR COMPLIANCE → FOR SIGNATURE OF RTD"]);
});

test("lumipat lang ng unit → galaw rin", () => {
  const r = statusUpdate(existing(), row({ unit: "Office of the RTD" }), T);
  expect(r.data.currentLocation).toBe("Office of the RTD");
  expect(r.data.trackerSteps.monitoring.statusChangedAt).toBe(T);
  expect(r.data.trackerSteps.monitoring.approvalRemarks).toBe("FOR COMPLIANCE");
});

test("naging APPROVED → approved step done", () => {
  const r = statusUpdate(existing(), row({ statusRaw: "APPROVED", isApproved: true }), T);
  expect(r.data.trackerSteps.approved).toEqual({ done: true, date: T });
});

test("blangkong status sa Excel ay hindi bumubura ng nasa portal", () => {
  expect(statusUpdate(existing(), row({ statusRaw: "" }), T)).toBeNull();
});

test("case sa portal na hindi pa minarkahang naipasa → minamarkahan", () => {
  const ex = existing();
  ex.trackerSteps.submitted = { done: false };
  const r = statusUpdate(ex, row(), T);
  expect(r.data.trackerSteps.submitted).toEqual({ done: true, date: "2026-05-01" });
});
