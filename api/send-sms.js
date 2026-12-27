import { guard } from "./_guard.js";

// Pinakamahabang SMS na tatanggapin (~5 text). Pinipigilan nitong maubos ang
// Semaphore credits sa isang napakahabang mensahe.
const MAX_MESSAGE = 800;

export default async function handler(req, res) {
  if (guard(req, res)) return;

  const { number, message } = req.body || {};
  const apiKey = process.env.REACT_APP_SEMAPHORE_KEY;

  if (!apiKey) { res.status(500).json({ error: "API key not configured" }); return; }
  if (!number || !message) { res.status(400).json({ error: "Missing number or message" }); return; }

  // Philippine mobile lang: 09XXXXXXXXX / 639XXXXXXXXX / +639XXXXXXXXX
  let cleanNum = String(number).replace(/\D/g, "").replace(/^0/, "63");
  if (/^9\d{9}$/.test(cleanNum)) cleanNum = "63" + cleanNum; // naka-save nang walang 0
  if (!/^639\d{9}$/.test(cleanNum)) {
    res.status(400).json({ error: "Hindi valid na Philippine mobile number." });
    return;
  }
  const text = String(message);
  if (text.length > MAX_MESSAGE) {
    res.status(400).json({ error: `Sobrang haba ng mensahe (max ${MAX_MESSAGE} characters).` });
    return;
  }

  try {
    const params = new URLSearchParams();
    params.append("apikey", apiKey);
    params.append("number", cleanNum);
    params.append("message", text);
    params.append("sendername", "SEMAPHORE");

    const response = await fetch("https://api.semaphore.co/api/v4/messages", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    const data = await response.json();
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
