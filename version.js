// src/lib/version.js — bersyon ng nakabukas na app.
// Kada update: palitan dito AT sa public/version.json (may test na nagbabantay na pareho).
export const VERSION = "28";
export const VERSION_DATE = "2026-12-29";

export const niceDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
export async function latestInfo(get = fetch) {
  const res = await get(`/version.json?t=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
/** Bersyon ng .exe kung sa desktop app nakabukas, o "" */
export const desktopVersion = (ua = navigator.userAgent) => (/Electron\//.test(ua) && /eb-?bernas-?portal\/(\d+\.\d+\.\d+)/i.exec(ua)?.[1]) || "";
export const older = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); return false; };
