// src/lib/appUpdate.js — may bago bang bersyon na na-deploy?
// Bawat deploy ay may bagong pangalan ang main.*.js. Inihahambing ang nakabukas
// ngayon sa nasa server. Walang kailangang baguhin kada deploy.
export const mainFile = (url) => (String(url || "").match(/main\.[\w-]+\.js/) || [])[0] || "";

export async function hasNewVersion(doc = document, get = fetch) {
  const mine = Array.from(doc.scripts).map((s) => mainFile(s.src)).find(Boolean);
  if (!mine) return false;                                  // npm start
  const res = await get(`/asset-manifest.json?t=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) return false;
  const live = mainFile((await res.json())?.files?.["main.js"]);
  return !!live && live !== mine;
}
