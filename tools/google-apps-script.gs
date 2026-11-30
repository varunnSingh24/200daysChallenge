/**
 * LockedIn — application receiver for Google Sheets.
 *
 * Paste this into the "LockedIn — Applications" sheet via
 * Extensions → Apps Script, then Deploy → New deployment → Web app
 * (Execute as: Me, Who has access: Anyone). Put the web-app URL in
 * assets/js/config.js → form.endpoint.
 */

// Columns you fill in yourself while reviewing — never written by the form.
const MANUAL_COLUMNS = ['status', 'myNotes'];
// Not worth storing.
const SKIP = ['pledge', '_gotcha'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const data = JSON.parse(e.postData.contents);
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];

    // Read header row; append any new fields the form sends as new columns.
    let headers = sheet.getLastColumn() > 0
      ? sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].filter(String)
      : [];
    Object.keys(data).forEach(function (k) {
      if (SKIP.indexOf(k) === -1 && headers.indexOf(k) === -1) headers.push(k);
    });
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);

    const row = headers.map(function (h) {
      if (MANUAL_COLUMNS.indexOf(h) !== -1) return h === 'status' ? 'New' : '';
      const v = data[h];
      return v === undefined || v === null ? '' : v;
    });
    sheet.appendRow(row);

    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

// Visit the web-app URL in a browser to confirm it's live.
function doGet() {
  return ContentService.createTextOutput('LockedIn applications endpoint is live.');
}

/** Optional: run once from the editor to format the sheet nicely. */
function setup() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  sheet.setName('Applications');
  sheet.setFrozenRows(1);
  sheet.setFrozenColumns(7);
  const header = sheet.getRange(1, 1, 1, sheet.getLastColumn());
  header.setFontWeight('bold').setBackground('#0a0a0b').setFontColor('#ff4d1a');

  // Status dropdown for your review workflow.
  const statusCol = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].indexOf('status') + 1;
  if (statusCol > 0) {
    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(['New', 'Shortlisted', 'Call booked', 'Accepted', 'Waitlist', 'Rejected'], true)
      .build();
    sheet.getRange(2, statusCol, 1000, 1).setDataValidation(rule);
  }

  // Colour the tier column.
  const tierCol = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].indexOf('tier') + 1;
  if (tierCol > 0) {
    const range = sheet.getRange(2, tierCol, 1000, 1);
    sheet.setConditionalFormatRules([
      SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('PRIORITY').setBackground('#ff4d1a').setFontColor('#ffffff').setRanges([range]).build(),
      SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('CONSIDER').setBackground('#e9b866').setRanges([range]).build(),
      SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('LOW').setFontColor('#8b877f').setRanges([range]).build(),
    ]);
  }
}
