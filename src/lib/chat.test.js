import { dmId, contactsOf, isUnread, matchMessage, threadTitle, splitLinks, caseId } from "./chat";
test("iisang usapan kahit sino ang nauna", () => { expect(dmId("A@x.com", "b@x.com")).toBe(dmId("B@x.com", "a@x.com")); });
test("case id: walang / na makakasira sa Firestore", () => { expect(caseId("Ana / Ben — Lot 1")).not.toContain("/"); });
test("ka-chat: approved lang, walang doble, hindi sarili", () => {
  const e = [{ email: "Maris@x", name: "Maris", approved: true }, { email: "new@x", name: "Bago", approved: false }, { email: "boss@x", name: "Boss", approved: true }];
  expect(contactsOf(e, [{ email: "boss@x", name: "Admin" }], "maris@x").map((c) => c.email)).toEqual(["boss@x"]);
});
test("hindi pa nabasa", () => {
  expect(isUnread({ lastAt: 5, lastBy: "a@x", reads: { b_x: 4 } }, "b@x")).toBe(true);
  expect(isUnread({ lastAt: 5, lastBy: "a@x", reads: { b_x: 5 } }, "b@x")).toBe(false);
  expect(isUnread({ lastAt: 5, lastBy: "b@x" }, "b@x")).toBe(false);
});
test("search sa text, pangalan ng file at nagpadala; hindi kasama ang binura", () => {
  const m = { text: "Ito na po", byName: "Maris", file: { name: "Lot 4410-B.dwg" } };
  expect(matchMessage(m, "4410 dwg")).toBe(true); expect(matchMessage(m, "maris")).toBe(true); expect(matchMessage(m, "wala")).toBe(false);
  expect(matchMessage({ ...m, deleted: true }, "maris")).toBe(false);
});
test("pamagat at link", () => {
  expect(threadTitle({ type: "dm", members: ["a@x", "b@x"] }, "a@x", [{ email: "b@x", name: "Ben" }])).toBe("Ben");
  expect(splitLinks("tingnan https://a.b/c ok").filter((x) => x.link)).toEqual([{ s: "https://a.b/c", link: true }]);
});
