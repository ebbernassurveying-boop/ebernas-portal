// src/lib/rtkJobs.js — laman ng rtkJobs na galing sa Reygun RTK (data = JSON na text)
const num = (v) => typeof v === "number" && Number.isFinite(v);
const pt = (p) => p && typeof p.n === "string" && num(p.N) && num(p.E) && { ...p, c: typeof p.c === "string" ? p.c : "", a: Array.isArray(p.a) && num(p.a[0]) && num(p.a[1]) && Math.abs(p.a[0]) <= 90 && Math.abs(p.a[1]) <= 180 ? p.a : null };
/** → { sys, datum, zone, pts, lots } o null kapag hindi mabasa */
export function readJob(text) {
  try {
    const d = JSON.parse(text); if (d.v !== 1 || !Array.isArray(d.pts)) return null;
    return { sys: d.sys, datum: d.datum, zone: d.zone, pts: d.pts.map(pt).filter(Boolean), lots: (Array.isArray(d.lots) ? d.lots : []).filter((l) => l && typeof l.n === "string" && Array.isArray(l.P)).map((l) => ({ n: l.n, P: l.P.map(pt).filter(Boolean) })).filter((l) => l.P.length > 2) };
  } catch { return null; }
}
// Ang text na nagsisimula sa = + - @ ay puwedeng maging formula sa Excel, kaya nilalagyan ng '
const cell = (v) => { let s = String(v ?? ""); if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const jobCsv = (j) => [["Point", "Code", "Northing", "Easting", "Elevation", "Status", "Oras"], ...j.pts.map((p) => [p.n, p.c, p.N.toFixed(3), p.E.toFixed(3), num(p.h) ? p.h.toFixed(3) : "", p.g ? "In-encode" : p.q === 4 ? "Fix" : "HINDI Fix", p.t || ""])].map((r) => r.map((v, i) => (i === 2 || i === 3 || i === 4 ? v : cell(v))).join(",")).join("\r\n");
export function ago(at, now = Date.now()) {
  const m = Math.floor((now - at) / 60000); if (!num(at)) return ""; if (m < 1) return "ngayon lang"; if (m < 60) return `${m} minuto ang nakalipas`; if (m < 1440) return `${Math.floor(m / 60)} oras ang nakalipas`;
  return new Date(at).toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
