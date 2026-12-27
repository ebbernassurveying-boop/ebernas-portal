import { parseSheetRows } from "./sheetRows";
import { planSync } from "./sheetSync";

jest.mock("../firebase", () => ({ db: {}, saveCase: jest.fn() }));
jest.mock("firebase/firestore", () => ({ doc: jest.fn(), getDocFromServer: jest.fn(), runTransaction: jest.fn(), setDoc: jest.fn() }));

const HEADER = ["FG", "LOCATION", "LOT NUMBER", "DATE", "CLAIMANT", "CURRENT UNIT", "CURRENT STATUS", "CONTACT PERSON"];

test("parseSheetRows — galing Google Sheet (petsa YYYY-MM-DD, Trans ID na may .0)", () => {
  const rows = parseSheetRows([
    HEADER,
    ["125544.0", "Bani", "77", "2026-05-01", "Rosa Ramos", "LES", "FOR COMPLIANCE", ""],
    ["---", "Agno", "12", "2026-06-02", " Ana Cruz ", "", "APPROVED 3/2/2026", ""],
    ["", "", "", "", "", "", "", ""],                       // blangko → laktaw
    ["1", "Bani", "77", "2026-05-01", "Rosa Ramos", "", "", ""], // doble → laktaw
  ]);
  expect(rows).toHaveLength(2);
  expect(rows[0]).toMatchObject({ key: "Rosa Ramos — Lot 77", transId: "125544", date: "2026-05-01", unit: "LES", isApproved: false });
  expect(rows[1]).toMatchObject({ key: "Ana Cruz — Lot 12", transId: "", isApproved: true });
});

test("planSync — update ang nagbago, bago ang wala pa, laktaw ang pareho", () => {
  const rows = parseSheetRows([
    HEADER,
    ["1", "Bani", "77", "2026-05-01", "Rosa Ramos", "LES", "FOR SIGNATURE", ""],
    ["2", "Bani", "78", "2026-05-01", "Pareho Lang", "LES", "FOR COMPLIANCE", ""],
    ["3", "Bani", "79", "2026-05-01", "Bagong Kliyente", "LES", "RECEIVED", ""],
  ]);
  const mk = (status) => ({
    currentLocation: "LES",
    trackerSteps: { submitted: { done: true }, trans_id: { transId: "x" }, monitoring: { approvalRemarks: status } },
  });
  const plan = planSync(rows, { "Rosa Ramos — Lot 77": mk("FOR COMPLIANCE"), "Pareho Lang — Lot 78": mk("FOR COMPLIANCE") }, "2026-10-23");
  expect(plan.updates.map((r) => r.key)).toEqual(["Rosa Ramos — Lot 77"]);
  expect(plan.added.map((r) => r.key)).toEqual(["Bagong Kliyente — Lot 79"]);
});

test("makeCaseMatcher — tugma kahit iba ang sulat, hindi hinuhulaan kung 2+", () => {
  const { makeCaseMatcher } = require("./sheetRows");
  const store = {
    "Juan Dela Cruz — Lot 4410-B": {},
    "Maria Santos — Lot 884": {},
    "Pedro Reyes — Lot 5": {}, "PEDRO REYES — Lot 5": {},   // dalawang posibleng tugma
    "Lumang Kaso": { lotNo: "12" },                         // lumang key na walang " — Lot"
  };
  const m = makeCaseMatcher(store);
  const row = (claimant, lot) => ({ key: `${claimant} — Lot ${lot}`, claimant, lot });
  expect(m(row("JUAN  DELA CRUZ", "4410 B")).key).toBe("Juan Dela Cruz — Lot 4410-B");
  expect(m(row("Juan Dela Cruz.", "Lot 4410-b")).key).toBe("Juan Dela Cruz — Lot 4410-B");
  expect(m(row("Maria Santos", "884")).key).toBe("Maria Santos — Lot 884");
  expect(m(row("Maria Santos", "885")).key).toBeNull();          // ibang lot = ibang kaso
  expect(m(row("Maria Santo", "884")).key).toBeNull();           // ibang pangalan = ibang kaso
  expect(m(row("pedro reyes", "5"))).toEqual({ key: null, ambiguous: ["Pedro Reyes — Lot 5", "PEDRO REYES — Lot 5"] });
  expect(m(row("LUMANG KASO", "12")).key).toBe("Lumang Kaso");
});

test("planSync — iba ang sulat sa portal: ina-update ang dati, hindi gumagawa ng bago", () => {
  const rows = parseSheetRows([
    HEADER,
    ["1", "Bani", "4410 B", "2026-05-01", "JUAN DELA CRUZ", "LES", "FOR SIGNATURE", ""],
    ["2", "Bani", "5", "2026-05-01", "Pedro Reyes", "LES", "FOR SIGNATURE", ""],
  ]);
  const k = (status) => ({ currentLocation: "LES", trackerSteps: { submitted: { done: true }, trans_id: { transId: "x" }, monitoring: { approvalRemarks: status } } });
  const plan = planSync(rows, {
    "Juan Dela Cruz — Lot 4410-B": k("FOR COMPLIANCE"),
    "Pedro Reyes — Lot 5 ": k("X"), "pedro reyes — Lot 5": k("X"),
  }, "2026-10-23");
  expect(plan.updates.map((u) => u.key)).toEqual(["Juan Dela Cruz — Lot 4410-B"]);
  expect(plan.added).toEqual([]);
  expect(plan.ambiguous.map((a) => a.row.claimant)).toEqual(["Pedro Reyes"]);
});
