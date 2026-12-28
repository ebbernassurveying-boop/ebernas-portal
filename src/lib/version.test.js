import { VERSION, VERSION_DATE, desktopVersion, older } from "./version";
import info from "../../public/version.json";
test("pareho ang version sa app at sa version.json", () => { expect([info.version, info.date]).toEqual([VERSION, VERSION_DATE]); expect(info.notes.length).toBeGreaterThan(0); });
test("bersyon ng desktop app", () => {
  expect(desktopVersion("Mozilla/5.0 eb-bernas-portal/1.2.0 Chrome/140 Electron/45.0 Safari")).toBe("1.2.0"); expect(desktopVersion("Mozilla/5.0 Chrome/140")).toBe("");
  expect(older("1.1.0", "1.2.0")).toBe(true); expect(older("1.10.0", "1.2.0")).toBe(false); expect(older("1.2.0", "1.2.0")).toBe(false);
});
