// api/_guard.js — pansamantalang bantay ng mga API endpoint
// ─────────────────────────────────────────────────────────────────────────────
// (Ang file na nagsisimula sa "_" ay HINDI nagiging endpoint sa Vercel.)
//
// Dati, kahit sinong website o script ay kayang tumawag sa /api/send-sms,
// at /api/send-telegram* — ubos ang Semaphore credits mo.
// Dito, tinatanggap lang ang tawag na galing mismo sa portal.
//
// TAPAT NA PAALALA: kayang pekein ng isang marunong na tao ang "Origin" header.
// Hinaharangan nito ang ibang website at ang karaniwang abuso, pero ang buong
// ayos ay kapag may tunay nang login (Firebase Auth) at tsine-check ito ng server.
//
// Kung may custom domain ka balang araw, idagdag sa Vercel env:
//   ALLOWED_ORIGINS = https://portal.example.com,https://iba.pa
// ─────────────────────────────────────────────────────────────────────────────

function allowedOrigins() {
  const list = [
    "https://ebernas-portal.vercel.app",
    "https://ebbernassurveying.vercel.app",
    "http://localhost:3000",
  ];
  // Itinatakda mismo ng Vercel: ang URL ng kasalukuyang deployment / preview
  for (const host of [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL, process.env.VERCEL_PROJECT_PRODUCTION_URL]) {
    if (host) list.push(`https://${host}`);
  }
  for (const o of String(process.env.ALLOWED_ORIGINS || "").split(",")) {
    if (o.trim()) list.push(o.trim().replace(/\/+$/, ""));
  }
  return list;
}

export function isAllowedOrigin(origin) {
  if (!origin) return false;
  return allowedOrigins().includes(String(origin).replace(/\/+$/, ""));
}

// Ise-set ang CORS para sa sariling portal lang, at sasagutin ang preflight.
// Ibinabalik ang `true` kung TAPOS na ang request (tinanggihan o OPTIONS).
export function guard(req, res, { methods = "POST" } = {}) {
  const origin = req.headers.origin || "";
  if (isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", `${methods}, OPTIONS`);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") { res.status(204).end(); return true; }
  if (!isAllowedOrigin(origin)) {
    res.status(403).json({ error: "Hindi pinapayagan ang request na ito." });
    return true;
  }
  if (!methods.split(",").map((m) => m.trim()).includes(req.method)) {
    res.setHeader("Allow", methods);
    res.status(405).json({ error: "Method not allowed" });
    return true;
  }
  return false;
}
