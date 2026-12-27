// src/lib/caseDiff.js
// ─────────────────────────────────────────────────────────────────────────────
// Alin lang sa mga case ang talagang nagbago?
//
// Dati, bawat pagbabago sa isang case ay nagse-save ulit ng LAHAT ng case
// (~775 writes bawat pindot). Mabagal, ubos ang Firestore quota, at kayang
// i-overwrite ang edit ng ibang staff gamit ang lumang kopya.
//
// Lahat ng tumatawag sa setCaseStore ay ganito ang anyo:
//   setCaseStore(p => ({ ...p, [client]: newData }))
// Kaya pareho pa rin ang object reference ng mga case na hindi ginalaw —
// sapat na ang `!==` para malaman kung alin ang binago.
// ─────────────────────────────────────────────────────────────────────────────

export function changedCaseKeys(prev, next) {
  const before = prev || {};
  return Object.keys(next || {}).filter(
    (key) => key && key.trim() && before[key] !== next[key]
  );
}
