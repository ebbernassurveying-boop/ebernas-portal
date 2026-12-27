import { schedText, schedChanged, dueReminders } from "./schedChat";
const s = { id: 1, type: "Survey", surveyType: "Relocation Survey", lotNo: "123", client: "Ana Cruz", date: "2027-01-04", time: "08:00", location: "Bani", assignedEmployees: ["m@x"] };
const emp = [{ email: "m@x", name: "Maris" }];
test("mensahe ng schedule", () => {
  expect(schedText("new", s, emp)).toBe("📅 New schedule\nMon, Jan 4, 2027, 8:00 AM\nRelocation Survey, Lot 123\nClient: Ana Cruz\nLocation: Bani\nAssigned: Maris");
});
test("nagbago ba", () => { expect(schedChanged(s, { ...s })).toBe(false); expect(schedChanged(s, { ...s, time: "09:00" })).toBe(true); expect(schedChanged(s, { ...s, assignedEmployees: [] })).toBe(true); });
test("paalala: gabi bago at umaga ng araw, oras sa Maynila", () => {
  const at = (t) => Date.parse(t);
  expect(dueReminders([s], emp, at("2027-01-03T16:59:00+08:00"))).toEqual([]);
  expect(dueReminders([s], emp, at("2027-01-03T17:00:00+08:00"))[0]).toMatchObject({ chat: "team", id: "sked_2027-01-04_eve" });
  expect(dueReminders([s], emp, at("2027-01-04T04:00:00+08:00"))).toEqual([]);
  const d = dueReminders([s, { ...s, time: "07:00", client: "Una" }, { ...s, chatTo: "g1" }, { ...s, chatTo: "none" }, { ...s, done: true }], emp, at("2027-01-04T06:00:00+08:00"));
  expect(d.map((x) => x.chat)).toEqual(["team", "g1"]); expect(d[0].id).toBe("sked_2027-01-04_day"); expect(d[0].text.indexOf("Una")).toBeLessThan(d[0].text.indexOf("Ana"));
});
import { alarmsDue, schedCard, googleCalendarLink, icsText } from "./schedChat";
test("alarm: tamang oras, tamang tao, isang beses", () => {
  const at = (x) => Date.parse(`2027-01-04T${x}:00+08:00`), m = { email: "M@x" }, n = { email: "j@x" };
  expect(alarmsDue([s], m, at("06:59"))).toEqual([]); const due = alarmsDue([s], m, at("07:00")); expect(due).toHaveLength(1);
  expect(alarmsDue([s], n, at("07:10"))).toEqual([]); expect(alarmsDue([s], { ...n, isAdmin: true }, at("07:10"))).toHaveLength(1);
  expect(alarmsDue([{ ...s, assignedEmployees: [] }], n, at("07:10"))).toHaveLength(1);
  expect(alarmsDue([s], m, at("08:00"))).toEqual([]); expect(alarmsDue([s], m, at("07:10"), [due[0].key])).toEqual([]);
  expect(alarmsDue([{ ...s, alarm: "none" }, { ...s, time: "" }, { ...s, done: true }], m, at("07:10"))).toEqual([]);
});
test("alarm sa gabi bago: 7 PM, kahit walang oras, at puwedeng patayin", () => {
  const eve = (x) => Date.parse(`2027-01-03T${x}:00+08:00`), m = { email: "m@x" };
  expect(alarmsDue([s], m, eve("18:59"))).toEqual([]);
  expect(alarmsDue([s, { ...s, id: 2, time: "" }], m, eve("19:00")).map((x) => x.eve)).toEqual([true, true]);
  expect(alarmsDue([{ ...s, eve: false }], m, eve("20:00"))).toEqual([]);
  expect(alarmsDue([s], m, Date.parse("2027-01-04T03:00:00+08:00"))).toEqual([]);
});
test("calendar ng cellphone", () => {
  const u = new URL(googleCalendarLink(schedCard(s)));
  expect(u.searchParams.get("dates")).toBe("20270104T000000Z/20270104T020000Z"); expect(u.searchParams.get("text")).toBe("Relocation Survey, Lot 123, Ana Cruz");
  expect(new URL(googleCalendarLink(schedCard({ ...s, time: "" }))).searchParams.get("dates")).toBe("20270104/20270105");
  const i = icsText(schedCard(s), "1"); expect(i).toContain("DTSTART:20270104T000000Z"); expect(i).toContain("TRIGGER:-PT1H"); expect(i).toContain("SUMMARY:Relocation Survey\\, Lot 123\\, Ana Cruz");
});

import { chatsFor } from "./schedChat";
test("padala sa group o sa naka-assign lang", () => {
  const two = { ...s, assignedEmployees: ["M@x", "j@x", "boss@x"], chatTo: "assigned", by: "boss@x" };
  expect(chatsFor(two, "Boss@x")).toEqual(["dm__boss_x__m_x", "dm__boss_x__j_x"]);
  expect(chatsFor({ ...s, chatTo: "none" }, "a")).toEqual([]); expect(chatsFor({ ...s, chatTo: "group__1" }, "a")).toEqual(["group__1"]); expect(chatsFor(s, "a")).toEqual(["team"]);
  expect(dueReminders([two], emp, Date.parse("2027-01-04T06:00:00+08:00")).map((x) => x.chat)).toEqual(["dm__boss_x__m_x", "dm__boss_x__j_x"]);
  const g = { ...s, assignedEmployees: [], chatTo: "group__1" }, t = Date.parse("2027-01-04T07:10:00+08:00");
  expect(alarmsDue([g], { email: "j@x", groups: [] }, t)).toEqual([]); expect(alarmsDue([g], { email: "j@x", groups: ["group__1"] }, t)).toHaveLength(1);
});
