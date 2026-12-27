import { dmId, contactsOf, isUnread, matchMessage, threadTitle, splitLinks, caseId, smsLink, smsNumbers, reactionList, isJumbo, previewOf, initials, usableStickers, BUILT_IN, BUILT_IN_OWNER } from "./chat";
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
test("I-text: tamang number at mensahe", () => {
  const p = [{ email: "a@x", mobile: "0917 123-4567" }, { email: "b@x", mobile: "" }, { email: "c@x", mobile: "09181234567" }];
  expect(smsLink(smsNumbers({ type: "dm", members: ["a@x", "me@x"] }, "me@x", p), "Lot 1 & 2, ok?")).toBe("sms:09171234567?body=Lot%201%20%26%202%2C%20ok%3F");
  expect(smsLink(smsNumbers({ type: "team", members: ["*"] }, "me@x", p), "x")).toBe("sms:09171234567,09181234567?body=x");
  expect(smsLink([], "x")).toBe("sms:?body=x");
});
test("reaction: pinagsasama, hindi kasama ang binawi", () => {
  expect(reactionList({ reactions: { a: { e: "❤️", n: "Ana" }, b: { e: "👍", n: "Ben" }, c: { e: "👍", n: "Cy" }, d: { e: "", n: "Di" } } })).toEqual([{ e: "👍", names: ["Ben", "Cy"] }, { e: "❤️", names: ["Ana"] }]);
  expect(reactionList({})).toEqual([]);
});
test("malaking emoji at preview ng sticker", () => {
  expect(isJumbo("❤️🔥 👍🏽")).toBe(true); expect(isJumbo("OK 👍")).toBe(false); expect(isJumbo("123")).toBe(false); expect(isJumbo("")).toBe(false); expect(isJumbo("😀😀😀😀😀😀😀")).toBe(false);
  expect(previewOf({ text: "", sticker: "x" })).toBe("Sticker");
});
test("initials", () => { expect(initials("Engr. Eugene Benedict Bernas")).toBe("EB"); expect(initials("maris")).toBe("M"); expect(initials("")).toBe("?"); });
test("sticker: kanya-kanya", () => {
  const all = [{ id: "1", by: "m@x" }, { id: "2", by: BUILT_IN_OWNER }, { id: "3", by: "m@x", hidden: true }];
  expect(usableStickers(all, "m@x").map((s) => s.id)).toEqual(["1"]);
  expect(usableStickers(all, BUILT_IN_OWNER).length).toBe(1 + BUILT_IN.length);
});
