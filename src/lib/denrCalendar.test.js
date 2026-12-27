import { denrEvents, denrUpdateText, sheetDigest } from "./denrCalendar";
import { applyDenrUpdate } from "./cenro";
import { dueReminders } from "./schedChat";
const K = "Ana Cruz — Lot 12";
const reqs = [{ name: "Tax Declaration", requested: "2026-12-01", received: "" }, { name: "LRA Certificate", requested: "2026-12-02", received: "2026-12-10" }];
const base = { trackerSteps: {} };
const cenro = applyDenrUpdate(base, { level: "cenro", office: "CENRO Alaminos", status: "FOR INSPECTION", date: "2026-12-03", note: "", reqs, sa: { requested: "", received: "", no: "" } });
const at = (d, l) => l.filter((e) => e.date === d).map((e) => e.text);
test("CENRO: galaw, request, nakuha, at follow-up lang sa hindi pa nakukuha", () => {
  const e = denrEvents({ [K]: cenro });
  expect(at("2026-12-01", e)).toEqual(["Ni-request: Tax Declaration"]);
  expect(at("2026-12-03", e)[0]).toContain("FOR INSPECTION");
  expect(at("2026-12-10", e)).toEqual(["Nakuha: LRA Certificate"]);
  expect(e.filter((x) => x.due).map((x) => x.date)).toEqual(["2026-12-16"]);
});
test("Region: kusang lipat pag tapos ang Survey Authority, at walang follow-up kapag approved", () => {
  const r = applyDenrUpdate(cenro, { level: "cenro", office: "CENRO Alaminos", status: "", date: "2026-12-20", note: "", reqs, sa: { requested: "2026-12-11", received: "2026-12-20", no: "77" } });
  const e = denrEvents({ [K]: r });
  expect(at("2026-12-20", e).join()).toContain("nasa Region");
  expect(e.filter((x) => x.due).map((x) => x.date)).toEqual(["2027-01-19"]);
  const ok = { ...r, trackerSteps: { ...r.trackerSteps, approved: { done: true, date: "2026-12-25" } } };
  expect(denrEvents({ [K]: ok }).some((x) => x.due)).toBe(false);
});
test("hindi pa sa DENR → wala sa calendar", () => { expect(denrEvents({ "B — Lot 1": { dateOfSurvey: "2026-12-01", trackerSteps: {} } })).toEqual([]); });
test("mensahe", () => {
  const t = denrUpdateText(K, base, cenro);
  expect(t).toContain("Nasa: CENRO Alaminos"); expect(t).toContain("Status: FOR INSPECTION");
  expect(denrUpdateText(K, cenro, cenro)).toBe("");
  expect(sheetDigest([])).toBe(""); expect(sheetDigest(Array(12).fill("x")).split("\n").pop()).toContain("at 2 pa");
});
test("kasama sa paalala ang DENR na due", () => {
  const r = dueReminders([], [], Date.parse("2026-12-16T06:00:00+08:00"), denrEvents({ [K]: cenro }));
  expect(r).toHaveLength(1); expect(r[0].chat).toBe("team"); expect(r[0].text).toContain("Tax Declaration");
});
