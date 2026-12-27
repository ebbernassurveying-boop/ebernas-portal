// src/lib/lotInput.js — mabilis na paglalagay ng datos: paste galing Excel at kuha sa mga case
import { looseLot } from "./sheetRows";
import { casesForLot, cleanLotName, lotNumbers } from "./lotGeo";

export const COLUMNS = [["lotNo", "Lot No."], ["owner", "May-ari"], ["taxDecNo", "Tax Dec No."], ["titleNo", "Title No."], ["contact", "Contact"], ["location", "Barangay"]];
const HEADERS = {
  lotNo: /^(lot|lot (no|num|number)|lote)$/, owner: /^(owner|claimant|client|may ari|name|pangalan|(name|pangalan) ng may ari|owner name|client name|name of (owner|claimant))$/,
  taxDecNo: /^(td|td no|tax dec|tax dec no|tax declaration|tax declaration no|arp|arp no)$/, titleNo: /^(title|title no|tct|tct no|oct|oct no|oct tct( no)?)$/,
  contact: /^(contact|contact no|contact number|contact person|mobile|mobile no|cp|cp no)$/, location: /^(barangay|brgy|location|lokasyon)$/,
};
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const bare = (s) => norm(String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, ""));

// Kopya galing Excel: tab ang pagitan, at may "..." kapag may enter sa loob ng cell
function cells(text) {
  const src = String(text || "").replace(/\r\n?/g, "\n"), sep = src.includes("\t") ? "\t" : ",";
  const out = [[]]; let cur = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c === '"' && src[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') quoted = false; else cur += c; }
    else if (c === '"' && !cur) quoted = true;
    else if (c === sep || c === "\n") { out[out.length - 1].push(cur.replace(/\s+/g, " ").trim()); cur = ""; if (c === "\n") out.push([]); }
    else cur += c;
  }
  out[out.length - 1].push(cur.replace(/\s+/g, " ").trim());
  return out.filter((r) => r.some(Boolean));
}

/** Kung may header, iyon ang masusunod kahit iba ang ayos ng column. Kung wala, ang ayos ng COLUMNS. */
export function parsePaste(text) {
  const rows = cells(text);
  if (!rows.length) return [];
  const head = rows[0].map((h) => Object.keys(HEADERS).find((k) => HEADERS[k].test(norm(h))));
  const hasHead = head.includes("lotNo");
  const keys = hasHead ? head : COLUMNS.map(([k]) => k);
  return rows.slice(hasHead ? 1 : 0).map((r) => {
    const o = {};
    keys.forEach((k, i) => { if (k && r[i] && !o[k]) o[k] = r[i]; });
    if (o.lotNo) o.lotNo = cleanLotName(o.lotNo);
    return o;
  });
}

export function rowsFromCases(caseStore, munName) {
  const out = [];
  for (const [key, d] of Object.entries(caseStore || {})) {
    for (const lot of lotNumbers(d?.lotNo || (key.match(/—\s+Lot\s+(.+)$/) || [])[1])) {
      if (!casesForLot({ [key]: d }, lot, munName).length) continue;
      out.push({
        lotNo: lot, owner: key.replace(/\s+—\s+Lot\s+.+$/, ""),
        ...(d.titleNo ? { titleNo: d.titleNo } : {}), ...(d.contact ? { contact: d.contact } : {}), caseKey: key,
      });
    }
  }
  return out;
}

/**
 * Ano ang mangyayari bago mag-save.
 * ready: [{lot, values, changed}]  same: bilang ng walang magbabago
 * problems: [{lotNo, why}]  hindi hinuhulaan ang malabo
 */
export function planRows(rows, lots, dataOf, { replace = false } = {}) {
  const byNo = new Map(), count = new Map(), ready = [], problems = [];
  lots.forEach((l) => { const k = looseLot(l.n); if (k) byNo.set(k, [...(byNo.get(k) || []), l]); });
  const where = (r) => `${looseLot(r.lotNo)}|${bare(r.location)}`;
  rows.forEach((r) => { if (r.lotNo) count.set(where(r), (count.get(where(r)) || 0) + 1); });
  let same = 0;
  for (const r of rows) {
    const { lotNo, ...given } = r;
    if (!lotNo) { problems.push({ lotNo: "(walang lot no.)", why: Object.values(given)[0] || "" }); continue; }
    if (count.get(where(r)) > 1) { problems.push({ lotNo, why: "dalawang beses sa listahan" }); continue; }
    let hits = byNo.get(looseLot(lotNo)) || [];
    if (hits.length > 1 && r.location) {
      const b = bare(r.location), near = hits.filter((l) => [l.s, dataOf(l).location].some((x) => x && bare(x) === b));
      if (near.length) hits = near;
    }
    if (!hits.length) { problems.push({ lotNo, why: "wala sa mapa" }); continue; }
    if (hits.length > 1) { problems.push({ lotNo, why: `${hits.length} ang ganitong lot no. sa mapa` }); continue; }
    const now = dataOf(hits[0]), values = {};
    for (const [k, v] of Object.entries(given)) if (v && v !== now[k] && (replace || !now[k])) values[k] = v;
    if (Object.keys(values).length) ready.push({ lot: hits[0], values, before: now }); else same++;
  }
  return { ready, same, problems };
}

/** Susunod na lote ayon sa numero na wala pang may-ari. */
export function nextBlank(lots, from, dataOf) {
  const cmp = (a, b) => a.n.localeCompare(b.n, undefined, { numeric: true }) || a.i - b.i;
  const list = lots.filter((l) => l.n && l.i !== from.i && !dataOf(l).owner).sort(cmp);
  return list.find((l) => cmp(l, from) > 0) || list[0] || null;
}
