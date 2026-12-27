// Pekeng Firestore sa memory — para masubok ang buong takbo ng sync.
const mockServer = { cases: {}, meta: {} };
const mockSaved = [];

jest.mock("../firebase", () => ({
  db: {},
  saveCase: async (key, data) => { mockSaved.push(key); mockServer.cases[key] = data; },
}));
jest.mock("firebase/firestore", () => ({
  doc: (db, col, id) => ({ col, id }),
  getDocFromServer: async (ref) => {
    const d = ref.col === "cases" ? mockServer.cases[ref.id] : mockServer.meta;
    return { exists: () => !!d, data: () => d };
  },
  runTransaction: async (db, fn) => fn({
    get: async () => ({ exists: () => Object.keys(mockServer.meta).length > 0, data: () => mockServer.meta }),
    set: (ref, data) => { Object.assign(mockServer.meta, data); },
  }),
  setDoc: async (ref, data) => { Object.assign(mockServer.meta, data); },
}));

const { runSheetSync } = require("./sheetSync");

const HEADER = ["FG", "LOCATION", "LOT NUMBER", "DATE", "CLAIMANT", "CURRENT UNIT", "CURRENT STATUS", "CONTACT PERSON"];
const sheet = (rows) => { global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ rows: [HEADER, ...rows] }) })); };
const kase = (status, extra = {}) => ({
  currentLocation: "LES", checklist: [{ name: "Valid IDs", status: "Complete" }],
  trackerSteps: { submitted: { done: true }, trans_id: { transId: "1" }, monitoring: { approvalRemarks: status } },
  ...extra,
});

beforeEach(() => {
  mockServer.cases = {};
  mockServer.meta = {};
  mockSaved.length = 0;
});

test("ina-update ang nagbago, nagdadagdag ng bago, at nagtatala sa meta", async () => {
  mockServer.cases["Rosa — Lot 77"] = kase("FOR COMPLIANCE");
  mockServer.cases["Ana — Lot 12"] = kase("FOR REVIEW");
  sheet([
    ["1", "Bani", "77", "2026-05-01", "Rosa", "LES", "FOR SIGNATURE", ""],
    ["1", "Agno", "12", "2026-05-01", "Ana", "LES", "FOR REVIEW", ""],
    ["9", "Bani", "99", "2026-10-01", "Bago", "Records", "RECEIVED", ""],
  ]);
  const r = await runSheetSync({ ...mockServer.cases }, { by: "eugene" });
  expect(r).toMatchObject({ updated: 1, added: 1, failed: 0, rows: 3 });
  expect(mockServer.cases["Rosa — Lot 77"].trackerSteps.monitoring.approvalRemarks).toBe("FOR SIGNATURE");
  expect(mockServer.cases["Rosa — Lot 77"].checklist).toEqual([{ name: "Valid IDs", status: "Complete" }]);
  expect(mockServer.cases["Bago — Lot 99"].importedFrom).toBe("gsheet:ALL SUBMITTED");
  expect(mockServer.meta).toMatchObject({ updated: 1, added: 1, error: "", lastBy: "eugene" });
});

test("lumang kopya sa device: hindi gagawa ng doble at hindi tatabunan ang edit ng iba", async () => {
  // Sa server: may case na wala pa sa device, at may bagong notes na idinagdag ng ibang staff
  mockServer.cases["Rosa — Lot 77"] = kase("FOR COMPLIANCE", { notes: "bagong notes ng iba" });
  mockServer.cases["Nasa Server — Lot 5"] = kase("FOR REVIEW", { notes: "huwag burahin" });
  sheet([
    ["1", "Bani", "77", "2026-05-01", "Rosa", "LES", "FOR SIGNATURE", ""],
    ["1", "Bani", "5", "2026-05-01", "Nasa Server", "LES", "FOR REVIEW", ""],
  ]);
  const staleDevice = { "Rosa — Lot 77": kase("FOR COMPLIANCE") };   // walang "Nasa Server", lumang Rosa
  const r = await runSheetSync(staleDevice, {});
  expect(r.added).toBe(0);
  expect(mockServer.cases["Nasa Server — Lot 5"].notes).toBe("huwag burahin");
  expect(mockServer.cases["Rosa — Lot 77"].notes).toBe("bagong notes ng iba");
  expect(mockServer.cases["Rosa — Lot 77"].trackerSteps.monitoring.approvalRemarks).toBe("FOR SIGNATURE");
});

test("isa lang ang nagsi-sync: laktaw kung kaka-sync lang ng iba", async () => {
  mockServer.meta = { startedAt: Date.now() - 60 * 1000 };
  sheet([]);
  expect(await runSheetSync({}, {})).toEqual({ skipped: "recent" });
  expect(global.fetch).not.toHaveBeenCalled();
  // "I-sync ngayon" (force) — pinapayagan pagkalipas ng 30 segundo
  sheet([["1", "Bani", "1", "", "X", "", "RECEIVED", ""]]);
  expect((await runSheetSync({}, { force: true })).added).toBe(1);
});

test("error ng Google Sheet → naitatala, walang binabago", async () => {
  global.fetch = jest.fn(async () => ({ ok: false, status: 503, json: async () => ({ error: "not-configured" }) }));
  await expect(runSheetSync({}, {})).rejects.toThrow("not-configured");
  expect(mockServer.meta.error).toBe("not-configured");
  expect(mockSaved).toEqual([]);
});

test("blangkong sheet → error, hindi binubura ang kahit ano", async () => {
  mockServer.cases["Rosa — Lot 77"] = kase("FOR COMPLIANCE");
  sheet([]);
  await expect(runSheetSync({ ...mockServer.cases }, {})).rejects.toThrow(/Walang nabasang row/);
  expect(mockSaved).toEqual([]);
});

test("iba ang sulat sa Sheet → isinusulat sa DATING case, walang bagong doble", async () => {
  mockServer.cases["Juan Dela Cruz — Lot 4410-B"] = kase("FOR COMPLIANCE", { notes: "dati" });
  sheet([["1", "Bani", "4410 B", "2026-05-01", "JUAN DELA CRUZ", "LES", "FOR SIGNATURE", ""]]);
  const r = await runSheetSync({ ...mockServer.cases }, {});
  expect(r).toMatchObject({ updated: 1, added: 0 });
  expect(Object.keys(mockServer.cases)).toEqual(["Juan Dela Cruz — Lot 4410-B"]);
  expect(mockServer.cases["Juan Dela Cruz — Lot 4410-B"].notes).toBe("dati");
});
