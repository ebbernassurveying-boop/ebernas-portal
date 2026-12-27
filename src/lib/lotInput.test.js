import { parsePaste, planRows, rowsFromCases, nextBlank } from "./lotInput";
const lots = ["7", "8", "10", "9", "9"].map((n, i) => ({ n, i, s: i === 3 ? "Garrita" : i === 4 ? "Tiep" : "" }));
const data = { 1: { owner: "Dati" } };
const dataOf = (l) => data[l.i] || {};

test("paste na may header, iba ang ayos ng column", () => {
  expect(parsePaste("Claimant\tLOT NO.\tTax Dec No.\nAna Cruz\tLot 7\t12-1\n\"Ben\nCruz\"\t8\t\n")).toEqual([
    { owner: "Ana Cruz", lotNo: "7", taxDecNo: "12-1" }, { owner: "Ben Cruz", lotNo: "8" }]);
});
test("paste na walang header", () => {
  expect(parsePaste("7\tAna\t12-1\tT-5")).toEqual([{ lotNo: "7", owner: "Ana", taxDecNo: "12-1", titleNo: "T-5" }]);
});
test("hindi pinapatungan ang may laman, at hindi hinuhulaan ang malabo", () => {
  const rows = [{ lotNo: "7", owner: "Ana" }, { lotNo: "8", owner: "Bago", titleNo: "T-1" }, { lotNo: "9", owner: "C" }, { lotNo: "99", owner: "D" }];
  const p = planRows(rows, lots, dataOf);
  expect(p.ready.map((x) => [x.lot.i, x.values])).toEqual([[0, { owner: "Ana" }], [1, { titleNo: "T-1" }]]);
  expect(p.problems.map((x) => x.lotNo)).toEqual(["9", "99"]);
  expect(planRows(rows, lots, dataOf, { replace: true }).ready[1].values.owner).toBe("Bago");
  expect(planRows([{ lotNo: "9", owner: "C", location: "Tiep" }], lots, dataOf).ready[0].lot.i).toBe(4);
  expect(planRows([{ lotNo: "7", owner: "A" }, { lotNo: "Lot 7", owner: "B" }], lots, dataOf).ready).toEqual([]);
});
test("kuha sa mga case: sariling munisipyo lang", () => {
  const cs = { "Ana — Lot 7": { lotNo: "7", titleNo: "T-1", propertyLocation: "Garrita, Bani" }, "Ben — Lot 8": { propertyLocation: "Agno" } };
  expect(rowsFromCases(cs, "Bani")).toEqual([{ lotNo: "7", owner: "Ana", titleNo: "T-1", caseKey: "Ana — Lot 7" }]);
});
test("susunod na lote: ayon sa numero, laktaw ang may may-ari na", () => {
  expect(nextBlank(lots, lots[0], dataOf).n).toBe("9");
});
