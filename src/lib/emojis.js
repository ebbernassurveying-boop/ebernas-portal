// src/lib/emojis.js — mga grupo sa emoji picker ng Messenger. Dito magdagdag o magbawas.
const w = (s) => s.trim().split(/\s+/);
export const EMOJI_GROUPS = [
  { name: "Popular", items: w("😀 😂 🤣 😊 😍 😘 😎 🤔 😅 😢 😭 😡 😴 🥳 🫠 🫡 🫣 🥹 🤝 👍 👎 👌 👏 🙏 💪 👋 ❤️ 🔥 🎉") },
  { name: "Work", items: w("✅ ❌ ⚠️ ⏰ 📌 📍 📷 📄 📐 🗺️ 🏠 🚗 🏍️ ☀️ 🌧️ ☕ 🍚 💰") },
  { name: "Aesthetic", items: w("🪼 🪽 🪩 🫧 🪬 🪷 🪸 🪐 ☄️ 🌌 🧿 🪭 🫙") },
  { name: "RPG", items: w("⚔️ 🛡️ 🗝️ 🔮 🪶 ⚜️ 🔱 🎴 🂡 🀅 ♟️ 👑 🫀 🫁") },
  { name: "Stars", items: w("✦ ✧ ★ ☆ ⋆ ✵ ✶ ✷ ✸ ✺ ✻ ✾ ✿ ❀ ❁ ❂ ⟡ ⟐") },
  { name: "Hearts", items: w("♡ ♥ ❥ ❣ ღ ❦ ❧ ♤ ♠ ♧ ♣ ♢ ♦") },
  { name: "Chess", items: w("♔ ♕ ♖ ♗ ♘ ♙ ♚ ♛ ♜ ♝ ♞ ♟") },
  { name: "Icons", items: w("♪ ♫ ♬ ♭ ♮ ♯ • ◦ ※ † ‡ § ∞ ☀ ☾ ☽ ☠ ☢ ☣ ☮ ☯ ⌘ ⇧") },
  { name: "Arrows", items: w("➤ ➜ ➝ ➞ ➡ ➢ ↳ » « › ‹") },
  { name: "Combos", wide: true, items: ["✦ . ⁺ . ✦ 🪐 ✦ . ⁺ . ✦", "⋆｡°✩ 🫧🪽 ✩°｡⋆", "⚔️ 🛡️ 👑 🔥", "🧿 🗝️ 🂡 🔮", "🎧 ⋆ ˚｡⋆ ♪ ♫ ⋆｡˚ ⋆"] },
  { name: "Kaomoji", wide: true, items: ["(ﾉ◕ヮ◕)ﾉ*:・ﾟ✧", "٩(◕‿◕｡)۶", "( •̀ ω •́ )✧", "(⌐■_■)", "(¬‿¬)", "¯\\_(ツ)_/¯", "(つ≧▽≦)つ", "(｡•́‿•̀｡)", "( ˘ ³˘)♥", "(ง'̀-'́)ง", "ಠ_ಠ", "(╯°□°）╯︵ ┻━┻"] },
  { name: "Dividers", wide: true, items: ["【 】", "「 」", "『 』", "《 》", "────────", "════════", "┈┈┈┈┈┈┈┈", "⋆⋅☆⋅⋆", "✦────✦", "•─────•"] },
];
