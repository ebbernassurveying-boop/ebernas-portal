import { readJob, jobCsv, ago } from "./rtkJobs";
const J = { v: 1, sys: "PTM", pts: [{ n: "M1", c: "=HYPERLINK(1)", N: 1790462.55, E: 378210.297, a: [16.18, 119.86], q: 4 }, { n: "x" }, { n: "B", N: 1, E: 2, g: 1, a: [999, 0] }], lots: [{ n: "77", P: [{ n: "1", N: 1, E: 1 }] }] };
test("binabasa ang tama, tinatanggal ang sira", () => { const d = readJob(JSON.stringify(J)); expect(d.pts.map((p) => p.n)).toEqual(["M1", "B"]); expect(d.pts[1].a).toBe(null); expect(d.lots).toEqual([]); expect(readJob("{sira")).toBe(null); expect(readJob('{"v":9}')).toBe(null); });
test("CSV: 3 decimal at walang formula", () => { const c = jobCsv(readJob(JSON.stringify(J))); expect(c).toContain("1790462.550,378210.297"); expect(c).toContain("'=HYPERLINK"); });
test("oras", () => { expect(ago(1000, 2000)).toBe("ngayon lang"); expect(ago(0, 5 * 60000)).toBe("5 minuto ang nakalipas"); });
