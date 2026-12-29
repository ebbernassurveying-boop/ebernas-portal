/* RECEIPT NO. galing sa field. Nakatago bilang text sa schedule at sa income record;
   puwedeng higit sa isa, hal. "1234, 1235". */

export const splitReceipts = (v) => String(v || "").split(/[,;/\n]+/).map((x) => x.trim()).filter(Boolean);
export const cleanReceipt = (v) => splitReceipts(v).join(", ");
/** Pangkumpara: "OR No. 001234", "#1234" at "1234" ay iisa. */
export const receiptKey = (x) => String(x).toUpperCase().replace(/^\s*(O\.?R\.?|NO\.?|#|\s)+(?=[\s#.:-]*\w)/, "").replace(/[^A-Z0-9]/g, "").replace(/^0+(?=\w)/, "");

/** Mga record na may kaparehong receipt no. Ang `skip` ay ang record na ine-edit mismo. */
export function sameReceipt(value, records, skip = () => false) {
  const mine = new Set(splitReceipts(value).map(receiptKey).filter(Boolean));
  if (!mine.size) return [];
  return records.filter((r) => r.receiptNo && !skip(r) && splitReceipts(r.receiptNo).some((x) => mine.has(receiptKey(x))));
}

export function matchIncome(i, q) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  const k = receiptKey(s);
  return [i.client, i.description, i.receiptNo].some((v) => String(v || "").toLowerCase().includes(s))
    || (!!k && splitReceipts(i.receiptNo).some((x) => receiptKey(x) === k));
}
