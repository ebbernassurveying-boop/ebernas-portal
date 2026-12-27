import { guard } from "./_guard.js";

const MAX_MESSAGE = 4000; // limit ng Telegram ay 4096

export default async function handler(req, res) {
  if (guard(req, res)) return;

  const { chatId, message } = req.body || {};
  const token = process.env.REACT_APP_TELEGRAM_TOKEN;

  if (!token) { res.status(500).json({ error: "Telegram not configured" }); return; }
  if (!chatId || !message) { res.status(400).json({ error: "Missing chatId or message" }); return; }
  if (!/^-?\d{5,16}$/.test(String(chatId).trim())) {
    res.status(400).json({ error: "Hindi valid na Telegram Chat ID." });
    return;
  }
  if (String(message).length > MAX_MESSAGE) {
    res.status(400).json({ error: "Sobrang haba ng mensahe." });
    return;
  }

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: String(chatId).trim(), text: String(message), parse_mode: "HTML" }),
    });
    const data = await response.json();
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}
