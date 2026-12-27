import { EMOJI_GROUPS } from "./emojis";
test("walang laman o doble sa bawat grupo", () => {
  EMOJI_GROUPS.forEach((g) => { expect(g.items.length).toBeGreaterThan(3); expect(new Set(g.items).size).toBe(g.items.length); expect(g.items.every((x) => x.trim())).toBe(true); });
});
