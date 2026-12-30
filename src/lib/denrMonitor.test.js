import { remarkKind, parseDay, denrItem, buildDenrSummary } from "./denrMonitor";

const TODAY = new Date(2026, 9, 15); // Oct 15, 2026

const mk = (monitoring = {}, extra = {}) => ({
  lotNo: "1234",
  trackerSteps: {
    survey_done: { done: true },
    submitted: { done: true, dateValue: "2026-07-01" },
    trans_id: { done: true, transId: "R1-2026-0091" },
    monitoring,
    ...(extra.steps || {}),
  },
  ...extra.data,
});

test("remarkKind — dropdown at raw Excel status", () => {
  expect(remarkKind("Pending")).toBe("action");
  expect(remarkKind("For Compliance")).toBe("action");
  expect(remarkKind("FOR COMPLIANCE")).toBe("action");
  expect(remarkKind("For Resubmission")).toBe("action");
  expect(remarkKind("RETURNED - LACKING DOCS")).toBe("action");
  expect(remarkKind("DISAPPROVED")).toBe("action");
  expect(remarkKind("Rejected")).toBe("action");
  expect(remarkKind("Resubmitted")).toBe("resubmitted");
  expect(remarkKind("Approved")).toBe("approved");
  expect(remarkKind("APPROVED 3/2/2026")).toBe("approved");
  expect(remarkKind("FOR APPROVAL OF RTD")).toBe("waiting");
  expect(remarkKind("FOR SIGNATURE")).toBe("waiting");
  expect(remarkKind("")).toBe("none");
});

test("parseDay — ISO, en-PH, at sira", () => {
  expect(parseDay("2026-04-02")).toEqual(new Date(2026, 3, 2));
  expect(parseDay("4/2/2026")).toEqual(new Date(2026, 3, 2));
  expect(parseDay("hindi petsa")).toBeNull();
  expect(parseDay("")).toBeNull();
});

test("hindi pa naipapasa → wala sa monitoring", () => {
  expect(denrItem("A", { trackerSteps: { survey_done: { done: true } } }, TODAY)).toBeNull();
  expect(denrItem("A", { trackerSteps: { submitted: { done: false } } }, TODAY)).toBeNull();
});

test("For Compliance na lagpas na ang re-submit date → overdue", () => {
  const it = denrItem("Juan Cruz — Lot 1234",
    mk({ approvalRemarks: "For Compliance", pendingReason: "Kulang ang Land Status", resubmitDate: "2026-10-10" }), TODAY);
  expect(it.stage).toBe("action");
  expect(it.overdue).toBe(true);
  expect(it.daysToResubmit).toBe(-5);
  expect(it.name).toBe("Juan Cruz");
  expect(it.transId).toBe("R1-2026-0091");
});

test("Resubmitted kahit may lumang dahilan → naghihintay, hindi action", () => {
  const it = denrItem("A", mk({ approvalRemarks: "Resubmitted", pendingReason: "luma" }), TODAY);
  expect(it.stage).toBe("waiting");
});

test("walang remark pero may dahilan → action", () => {
  expect(denrItem("A", mk({ pendingReason: "Kulang ang deed" }), TODAY).stage).toBe("action");
});

test("naghihintay 30+ araw mula sa huling update → stale", () => {
  const it = denrItem("A", mk({ approvalRemarks: "FOR SIGNATURE", remarksDate: "2026-09-01" }), TODAY);
  expect(it.stage).toBe("waiting");
  expect(it.daysSinceUpdate).toBe(44);
  expect(it.stale).toBe(true);
});

test("bagong history entry ang huling update", () => {
  const it = denrItem("A", mk({ monitoringLog: [{ date: "2026-10-10", note: "binisita" }] }), TODAY);
  expect(it.daysSinceUpdate).toBe(5);
  expect(it.stale).toBe(false);
});

test("import: petsa nasa submitted.date, raw status sa approvalRemarks", () => {
  const data = { trackerSteps: { submitted: { done: true, date: "2026-05-20" }, monitoring: { approvalRemarks: "FOR COMPLIANCE" } } };
  const it = denrItem("Pedro — Lot 9", data, TODAY);
  expect(it.stage).toBe("action");
  expect(it.daysSinceSubmit).toBe(148);
});

test("approved step done → approved kahit may lumang remark", () => {
  expect(denrItem("A", mk({ approvalRemarks: "Pending" }, { steps: { approved: { done: true } } }), TODAY).stage).toBe("approved");
});

test("summary — overdue ang una, tapos dueSoon, tapos pinakamatagal", () => {
  const store = {
    "Due Soon": mk({ approvalRemarks: "For Compliance", resubmitDate: "2026-10-18" }),
    "Old Action": mk({ approvalRemarks: "Pending", remarksDate: "2026-08-01" }),
    "Overdue": mk({ approvalRemarks: "For Resubmission", resubmitDate: "2026-10-01" }),
    "Waiting": mk({ approvalRemarks: "FOR SIGNATURE", remarksDate: "2026-10-14" }),
    "Stale": mk({ approvalRemarks: "FOR SIGNATURE", remarksDate: "2026-08-15" }),
    "Done": mk({ approvalRemarks: "Approved" }),
    "Not yet": { trackerSteps: { survey_done: { done: true } } },
    "": mk({}),
  };
  const s = buildDenrSummary(store, TODAY);
  expect(s.action.map((x) => x.key)).toEqual(["Overdue", "Due Soon", "Old Action"]);
  expect(s.waiting.map((x) => x.key)).toEqual(["Stale", "Waiting"]);
  expect(s.stale.map((x) => x.key)).toEqual(["Stale"]);
  expect(s.approved.map((x) => x.key)).toEqual(["Done"]);
  expect(s.inProgress.map((x) => x.key)).toEqual(["Waiting"]);
  expect(s.olderApproved.map((x) => x.key)).toEqual(["Done"]); // walang petsa ng approval → luma
  expect(s.total).toBe(6);
  expect(s.overdue).toBe(1);
});

test("statusChangedAt — bagong palit ng status ay hindi na stale", () => {
  const it = denrItem("A", mk({ approvalRemarks: "FOR SIGNATURE", remarksDate: "2026-08-01", statusChangedAt: "2026-10-12" }), TODAY);
  expect(it.daysSinceUpdate).toBe(3);
  expect(it.stale).toBe(false);
});

test("bagong approved vs luma", () => {
  const store = {
    Bago: mk({ approvalRemarks: "Approved" }, { steps: { approved: { done: true, dateValue: "2026-10-01" } } }),
    Luma: mk({ approvalRemarks: "Approved" }, { steps: { approved: { done: true, dateValue: "2026-05-01" } } }),
  };
  const s = buildDenrSummary(store, TODAY);
  expect(s.recentApproved.map((x) => x.key)).toEqual(["Bago"]);
  expect(s.olderApproved.map((x) => x.key)).toEqual(["Luma"]);
});

test("On Process → wala sa DENR monitoring", () => {
  expect(denrItem("A", mk({}, { data: { overallStatus: "On Process" } }), TODAY)).toBeNull();
  expect(denrItem("A", mk({}, { data: { overallStatus: " on-process " } }), TODAY)).toBeNull();
  expect(denrItem("A", mk({ approvalRemarks: "On Process" }), TODAY)).toBeNull();
  expect(remarkKind("On Process")).toBe("waiting");
  const summary = buildDenrSummary({ A: mk({}, { data: { overallStatus: "ON PROCESS" } }), B: mk({}, { data: { overallStatus: "For Approval" } }) }, TODAY);
  expect(summary.total).toBe(1);
});

test("On Process — mas bagong Monitoring status ang masusunod sa lumang Overall Status", () => {
  const it = denrItem("A", mk({ approvalRemarks: "For Compliance" }, { data: { overallStatus: "ON PROCESS" } }), TODAY);
  expect(it.stage).toBe("action");
});

test("On Process — kasama pa rin ang nasa CENRO at ang approved na", () => {
  const cenro = denrItem("A", mk({ approvalRemarks: "On Process" }, { data: { denrAt: { level: "cenro", office: "X", since: "2026-10-01" } } }), TODAY);
  expect(cenro.level).toBe("cenro");
  const done = denrItem("B", mk({}, { data: { overallStatus: "On Process" }, steps: { approved: { done: true } } }), TODAY);
  expect(done.stage).toBe("approved");
});
