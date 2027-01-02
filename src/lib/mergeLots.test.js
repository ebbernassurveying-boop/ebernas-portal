import { mergeLots } from "./lotGeo";
const sq = (n, x, a, w = 0.0002) => ({ n, s: "", r: [[120 + x, 16], [120 + x + w, 16], [120 + x + w, 16 + w], [120 + x, 16 + w]], ...(a ? { a } : {}) });
const old = [sq("1", 0, { owner: "JUAN", plan: "CAD 500-D" }), sq("2", 0.001), sq("3", 0.002), sq("", 0.003)];
test("kulang na lote: idinadagdag, nananatili ang iba", () => { const m = mergeLots(old, [sq("99", 0.01)]); expect([m.added, m.replaced, m.lots.length]).toEqual([1, 0, 5]); expect(m.lots.slice(0, 4)).toEqual(old); });
test("parehong lote: ina-update ang hugis, hindi nawawala ang may-ari", () => { const m = mergeLots(old, [sq("LOT 1", 0.00002, { titleNo: "T-1" })]); expect([m.added, m.replaced, m.lots.length]).toEqual([0, 1, 4]); expect(m.lots[0].a).toEqual({ owner: "JUAN", plan: "CAD 500-D", titleNo: "T-1" }); expect(m.lots[0].r[0][0]).toBeCloseTo(120.00002, 9); });
test("parehong numero pero ibang lugar o ibang plan: dagdag, hindi palit", () => { expect(mergeLots(old, [sq("1", 0.0015)]).replaced).toBe(0); expect(mergeLots(old, [sq("1", 0, { plan: "PSU-123" })]).replaced).toBe(0); });
test("walang numero at ulit na upload: hindi dumodoble", () => { const m = mergeLots(old, old); expect([m.added, m.replaced, m.lots.length]).toEqual([0, 4, 4]); });
test("hindi binabago ang orihinal", () => { const b = JSON.stringify(old); mergeLots(old, [sq("1", 0), sq("7", 1)]); expect(JSON.stringify(old)).toBe(b); });
