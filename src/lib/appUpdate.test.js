import { hasNewVersion } from "./appUpdate";
const doc = (src) => ({ scripts: [{ src }] });
const live = (f, ok = true) => async () => ({ ok, json: async () => ({ files: { "main.js": f } }) });
test("abiso lang kapag iba na ang bersyon sa server", async () => {
  const mine = doc("https://x.app/static/js/main.aaa111.js");
  expect(await hasNewVersion(mine, live("./static/js/main.bbb222.js"))).toBe(true);
  expect(await hasNewVersion(mine, live("./static/js/main.aaa111.js"))).toBe(false);
  expect(await hasNewVersion(mine, live("", false))).toBe(false);
  expect(await hasNewVersion(doc("http://localhost:3000/static/js/bundle.js"), live("./main.b.js"))).toBe(false);
});
