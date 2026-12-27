// api/sheet-sync.js — kinukuha ang "ALL SUBMITTED" mula sa Google Sheet
// ─────────────────────────────────────────────────────────────────────────────
// Ang portal → dito → Apps Script ng Google Sheet (tools/google-sheet-sync.gs).
// Nasa Vercel env lang ang URL at ang password, hindi sa code (public ang repo):
//   SHEET_SYNC_URL  = Web app URL ng Apps Script
//   SHEET_SYNC_KEY  = parehong SYNC_KEY na nasa Apps Script
// ─────────────────────────────────────────────────────────────────────────────
import { guard } from "./_guard.js";

export default async function handler(req, res) {
  if (guard(req, res, { methods: "POST" })) return;
  res.setHeader("Cache-Control", "no-store");

  const url = process.env.SHEET_SYNC_URL;
  const key = process.env.SHEET_SYNC_KEY;
  if (!url || !key) {
    res.status(503).json({ error: "not-configured" });
    return;
  }

  try {
    const r = await fetch(`${url}${url.includes("?") ? "&" : "?"}key=${encodeURIComponent(key)}`, { redirect: "follow" });
    const text = await r.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      res.status(502).json({ error: "Hindi mabasa ang sagot ng Google Sheet. Tingnan kung naka-deploy ang Apps Script bilang Web app (Anyone)." });
      return;
    }
    if (data.error) {
      res.status(502).json({ error: data.error });
      return;
    }
    if (!Array.isArray(data.rows)) {
      res.status(502).json({ error: "Walang laman na rows galing sa Google Sheet." });
      return;
    }
    res.status(200).json({ rows: data.rows, fetchedAt: data.fetchedAt || new Date().toISOString() });
  } catch (err) {
    res.status(502).json({ error: "Hindi maabot ang Google Sheet: " + err.message });
  }
}
