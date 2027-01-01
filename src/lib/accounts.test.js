let D, U, cur, net;
jest.mock("../firebase", () => ({ db: {} }));
jest.mock("firebase/firestore", () => ({
  collection: (_, c) => c, doc: (_, c, id) => [c, id], deleteField: () => "__del",
  getDocs: async (c) => ({ docs: Object.entries(global.T.D[c]).map(([id, v]) => ({ id, data: () => ({ ...v }) })) }),
  updateDoc: async ([c, id], v) => { const o = global.T.D[c][id]; Object.entries(v).forEach(([k, x]) => { if (x === "__del") delete o[k]; else o[k] = x; }); },
}));
jest.mock("./adminAuth", () => {
  const err = (code) => Object.assign(new Error(code), { code: "auth/" + code }), T = () => global.T;
  const net = () => { if (!T().net) throw err("network-request-failed"); };
  return {
    fbCreate: async (e, p) => { net(); if (T().U[e]) throw err("email-already-in-use"); if (p.length < 6) throw err("weak-password"); return (T().cur = T().U[e] = { uid: "u" + Object.keys(T().U).length, email: e, pw: p, emailVerified: false }); },
    fbSignIn: async (e, p) => { net(); const u = T().U[e]; if (!u || u.pw !== p) throw err("invalid-credential"); return (T().cur = u); },
    fbSignOut: async () => { T().cur = null; },
    fbChangePassword: async (o, n) => { net(); if (!T().cur || T().cur.pw !== o) throw err("invalid-credential"); T().cur.pw = n; },
  };
});
const { signInMember, changeMemberPassword, movedCount } = require("./accounts");
beforeEach(() => {
  if (!global.crypto?.getRandomValues) global.crypto = require("crypto").webcrypto;
  D = { employees: { "Ana@x.ph": { email: "Ana@x.ph", name: "Ana", password: "anaPass1", approved: true, role: "employee" }, "ben@x.ph": { email: "ben@x.ph", name: "Ben", password: "benPass1", approved: false }, "cy@x.ph": { email: "cy@x.ph", name: "Cy", password: "1234", approved: true } }, agents: { ag1: { username: "ag1", name: "Ag", password: "agPass1" } } };
  U = {}; global.T = { D, U, cur, net: true };
});
test("unang login: dating password, pasok, nalipat, hindi binura ang luma", async () => {
  const r = await signInMember("ana@X.ph ", "anaPass1");
  expect(r.data).toEqual({ email: "Ana@x.ph", name: "Ana", approved: true, role: "employee" });
  expect(D.employees["Ana@x.ph"]).toMatchObject({ password: "anaPass1", uid: "u0" });
  expect((await signInMember("ana@x.ph", "anaPass1")).data.name).toBe("Ana"); expect(Object.keys(U)).toHaveLength(1);
});
test("walang Firebase/internet sa paglilipat: pasok pa rin", async () => { global.T.net = false; expect(await signInMember("ana@x.ph", "anaPass1")).toBeTruthy(); expect(D.employees["Ana@x.ph"].uid).toBeUndefined(); });
test("maikling password: pasok pa rin, hindi pa nalilipat", async () => { expect(await signInMember("cy@x.ph", "1234")).toBeTruthy(); expect(D.employees["cy@x.ph"].uid).toBeUndefined(); });
test("hindi approved, mali, at blangko: hindi pasok", async () => { for (const [a, b] of [["ben@x.ph", "benPass1"], ["ana@x.ph", "mali"], ["ana@x.ph", ""], ["", ""], ["wala", "x"]]) expect(await signInMember(a, b)).toBeNull(); });
test("agent: pasok at nalilipat kahit username lang", async () => { const r = await signInMember("AG1", "agPass1"); expect(r.col).toBe("agents"); expect(r.data.password).toBeUndefined(); expect(D.agents.ag1.authEmail).toMatch(/^agent-/); delete D.agents.ag1.password; expect(await signInMember("ag1", "agPass1")).toBeTruthy(); });
test("ibang tao na gumawa ng account sa email ng staff: hindi pasok", async () => { U["ana@x.ph"] = { uid: "h", email: "ana@x.ph", pw: "hackhack", emailVerified: false }; expect(await signInMember("ana@x.ph", "hackhack")).toBeNull(); expect(global.T.cur).toBeNull(); expect(await signInMember("ana@x.ph", "anaPass1")).toBeTruthy(); });
test("nag-forgot password: bago ang gumagana, patay ang luma", async () => { U["ana@x.ph"] = { uid: "r", email: "ana@x.ph", pw: "bagoBago1", emailVerified: true }; expect(await signInMember("ana@x.ph", "bagoBago1")).toBeTruthy(); expect(await signInMember("ana@x.ph", "anaPass1")).toBeNull(); });
test("change password: staff, maikling luma, at agent; ang iba ay hindi naaapektuhan", async () => {
  await expect(changeMemberPassword("ana@x.ph", "mali", "bagoBago1")).rejects.toMatchObject({ code: "auth/invalid-credential" });
  for (const [n, o] of [["ana@x.ph", "anaPass1"], ["cy@x.ph", "1234"], ["ag1", "agPass1"]]) { await changeMemberPassword(n, o, "bagoBago1"); expect(await signInMember(n, o)).toBeNull(); expect(await signInMember(n, "bagoBago1")).toBeTruthy(); }
  await changeMemberPassword("ana@x.ph", "bagoBago1", "pangatlo3"); expect(await signInMember("ana@x.ph", "pangatlo3")).toBeTruthy(); expect(D.employees["ben@x.ph"].password).toBe("benPass1");
});
test("bilang ng nalipat", async () => { await signInMember("ana@x.ph", "anaPass1"); expect(await movedCount()).toEqual({ moved: 1, total: 3, left: ["Cy", "Ag"] }); });
