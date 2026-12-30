import { cleanReceipt, receiptKey, sameReceipt, matchIncome } from "./receipts";

test("nililinis ang maraming receipt no.", () => {
  expect(cleanReceipt(" 1234 ,1235; ")).toBe("1234, 1235");
  expect(cleanReceipt(undefined)).toBe("");
});
test("iisa ang 001234, #1234 at OR No. 1234", () => {
  for (const x of ["1234", "001234", "#1234", "OR No. 1234", "O.R. 1234", "or# 01234"]) expect(receiptKey(x)).toBe("1234");
  expect(receiptKey("A-0012")).toBe("A0012");
  expect(receiptKey("NOR12")).not.toBe("");
});
test("nahuhuli ang doble pero hindi ang sarili", () => {
  const r = [{ id: 1, receiptNo: "1234, 1235" }, { id: 2, receiptNo: "" }, { id: 3, receiptNo: "9" }];
  expect(sameReceipt("OR 1235", r).map((x) => x.id)).toEqual([1]);
  expect(sameReceipt("1235", r, (x) => x.id === 1)).toEqual([]);
  expect(sameReceipt("", r)).toEqual([]);
  expect(sameReceipt("123", r)).toEqual([]);
});
test("hanap sa income", () => {
  const i = { client: "Juan Cruz", description: "Lot 5", receiptNo: "001234" };
  expect(matchIncome(i, "juan")).toBe(true);
  expect(matchIncome(i, "OR 1234")).toBe(true);
  expect(matchIncome(i, "777")).toBe(false);
  expect(matchIncome({ client: "X" }, "")).toBe(true);
});
