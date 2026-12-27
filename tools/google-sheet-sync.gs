/**
 * E.B. BERNAS PORTAL — Google Sheet → Portal sync
 * ─────────────────────────────────────────────────────────────────────────────
 * Saan ilalagay: sa Google Sheet na may "ALL SUBMITTED" na tab →
 *   Extensions → Apps Script → burahin ang laman → i-paste ito → Save.
 *
 * Ano ang ginagawa: ibinibigay ang laman ng "ALL SUBMITTED" (column A–I)
 * sa portal, KUNG tama ang SYNC_KEY. Walang binabago sa Sheet — basa lang.
 *
 * 1) Palitan ang SYNC_KEY sa ibaba ng sariling mahabang password
 *    (hal. 30+ letra at numero). Ito rin ang ilalagay sa Vercel bilang
 *    SHEET_SYNC_KEY. Huwag ibigay kahit kanino.
 * 2) Deploy → New deployment → Web app
 *      Execute as:      Me
 *      Who has access:  Anyone
 *    Kopyahin ang "Web app URL" → ilagay sa Vercel bilang SHEET_SYNC_URL.
 * ─────────────────────────────────────────────────────────────────────────────
 */

const SYNC_KEY = "PALITAN-ITO-NG-MAHABANG-PASSWORD";
const SHEET_NAME = "ALL SUBMITTED";
const COLUMNS = 9; // A hanggang I (I = UPDATED BY, opsyonal)

function doGet(e) {
  const key = (e && e.parameter && e.parameter.key) || "";
  if (!SYNC_KEY || SYNC_KEY.indexOf("PALITAN-ITO") === 0 || key !== SYNC_KEY) {
    return reply_({ error: "Mali o walang SYNC_KEY." });
  }

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) return reply_({ error: 'Walang "' + SHEET_NAME + '" na tab sa Sheet.' });

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return reply_({ sheet: SHEET_NAME, rows: [] });

  const range = sheet.getRange(1, 1, lastRow, COLUMNS);
  const values = range.getValues();          // totoong value (para sa petsa)
  const shown = range.getDisplayValues();    // kung ano ang nakikita sa Sheet
  const tz = Session.getScriptTimeZone();

  const rows = values.map(function (row, i) {
    return row.map(function (v, j) {
      // Petsa → YYYY-MM-DD para walang kalituhan sa M/D o D/M
      if (Object.prototype.toString.call(v) === "[object Date]") return Utilities.formatDate(v, tz, "yyyy-MM-dd");
      return shown[i][j];
    });
  });

  return reply_({ sheet: SHEET_NAME, rows: rows, fetchedAt: new Date().toISOString() });
}

/**
 * ACTIVITY LOG: kapag may nag-edit ng row, isinusulat ang nag-edit sa column I.
 * Gagana lang kung "UPDATED BY" ang header ng I1. Kusa itong tumatakbo.
 * Madalas itinatago ng Google ang email kapag personal na Gmail ang gamit; kapag
 * ganoon, binubura ang lumang pangalan at pinaaalalahanan ang nag-edit na pumili.
 */
function onEdit(e) {
  const range = e && e.range;
  if (!range) return;
  const sheet = range.getSheet();
  if (sheet.getName() !== SHEET_NAME || range.getColumn() >= COLUMNS) return;
  if (!/^\s*UPDATED\s*BY\s*$/i.test(String(sheet.getRange(1, COLUMNS).getValue()))) return;
  const first = Math.max(2, range.getRow());
  const count = range.getLastRow() - first + 1;
  if (count < 1) return;
  const email = Session.getActiveUser().getEmail() || "";
  sheet.getRange(first, COLUMNS, count, 1).setValue(email);
  if (!email) SpreadsheetApp.getActiveSpreadsheet().toast("Piliin ang pangalan mo sa UPDATED BY (column I).", "Sino ang nag-update?", 6);
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
