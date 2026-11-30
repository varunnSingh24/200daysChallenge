/**
 * LockedIn application inbox (Google Sheets + Apps Script, free).
 *
 * What it does
 *  1. Receives every application from the website and adds it as a row.
 *  2. Emails you a short summary of each new application.
 *  3. When you change an applicant's status to "Accepted", it emails them a
 *     welcome message automatically (once only). "Rejected" can do the same
 *     if you switch sendRejectionEmail on.
 *
 * Setup (one time)
 *  - Extensions → Apps Script, paste this file, Save.
 *  - Choose `setup` in the function dropdown, click Run, and allow the
 *    permissions Google asks for (needed to send email from your account).
 *  - Deploy → New deployment → Web app. Execute as: Me. Who has access:
 *    Anyone. Copy the /exec URL into assets/js/config.js → form.endpoint.
 */

const SETTINGS = {
  coachName: 'Varun',
  instagramHandle: '@_varunnsingh24',
  instagramUrl: 'https://instagram.com/_varunnsingh24',
  notifyMe: true,              // email me for every new application
  sendAcceptanceEmail: true,   // email the applicant when status becomes "Accepted"
  sendRejectionEmail: false,   // email the applicant when status becomes "Rejected"
  confirmWithinHours: 48,
};

// Columns you fill in yourself while reviewing; the form never writes them.
const MANUAL_COLUMNS = ['status', 'myNotes', 'emailedAt'];
const SKIP = ['pledge', '_gotcha'];
const STATUSES = ['New', 'Shortlisted', 'Call booked', 'Accepted', 'Waitlist', 'Rejected'];

// The "LockedIn — Applications" sheet. Lets this script also work when it is
// created on script.google.com instead of from the sheet's Extensions menu.
const SHEET_ID = '1NDZjQHeexD4F4aP_zlPhmPxdYcWL-JnoLh3PbgFL_YE';

function ss_() {
  return SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(SHEET_ID);
}
function sheet_() {
  return ss_().getSheets()[0];
}
function headers_(sh) {
  return sh.getLastColumn() > 0 ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].filter(String) : [];
}
function firstName_(name) {
  return String(name || '').trim().split(/\s+/)[0] || 'there';
}

// ---------- 1. Receive applications ----------
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const data = JSON.parse(e.postData.contents);
    const sh = sheet_();
    const headers = headers_(sh);
    MANUAL_COLUMNS.concat(Object.keys(data)).forEach(function (k) {
      if (SKIP.indexOf(k) === -1 && headers.indexOf(k) === -1) headers.push(k);
    });
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);

    const row = headers.map(function (h) {
      if (h === 'status') return 'New';
      if (MANUAL_COLUMNS.indexOf(h) !== -1) return '';
      const v = data[h];
      return v === undefined || v === null ? '' : v;
    });
    sh.appendRow(row);

    if (SETTINGS.notifyMe) notifyMe_(data);
    return json_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return ContentService.createTextOutput('LockedIn applications endpoint is live.');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- 2. Email you about each new application ----------
function notifyMe_(d) {
  const me = Session.getEffectiveUser().getEmail();
  if (!me) return;
  const url = ss_().getUrl();
  const subject = 'LockedIn application: ' + (d.tier || '') + ' ' + (d.lockScore || '') + '/100 · ' + (d.name || 'Unknown');
  const body = [
    'New application for LockedIn 200.',
    '',
    'Name: ' + d.name + ' (' + d.age + ', ' + d.city + ')',
    'Instagram: ' + d.instagram + ' · WhatsApp: ' + d.phone,
    'Score: ' + d.lockScore + '/100 · Tier: ' + d.tier + (d.flags ? ' · Flags: ' + d.flags : ''),
    'Goal: ' + d.goal + ' · Weight: ' + d.weightKg + ' kg · Trains ' + d.trainDays + ' days/week',
    '',
    'Why now: ' + d.why,
    '',
    'Review and set a status in the sheet: ' + url,
  ].join('\n');
  MailApp.sendEmail(me, subject, body);
}

// ---------- 3. Email the applicant when you accept them ----------
// Runs on every edit (installed by setup). Only reacts to the status column.
function onStatusEdit(e) {
  if (!e || !e.range) return;
  const sh = e.range.getSheet();
  if (sh.getSheetId() !== sheet_().getSheetId()) return;
  if (e.range.getNumRows() !== 1 || e.range.getNumColumns() !== 1 || e.range.getRow() < 2) return;

  const headers = headers_(sh);
  const col = function (name) { return headers.indexOf(name) + 1; };
  if (e.range.getColumn() !== col('status')) return;

  const status = String(e.value || '').trim();
  const row = e.range.getRow();
  const emailedCell = col('emailedAt') ? sh.getRange(row, col('emailedAt')) : null;
  const already = emailedCell ? String(emailedCell.getValue()) : '';

  const get = function (name) { return col(name) ? sh.getRange(row, col(name)).getValue() : ''; };
  const to = String(get('email')).trim();
  if (!to) return;

  let sent = '';
  if (status === 'Accepted' && SETTINGS.sendAcceptanceEmail && already.indexOf('Accepted') === -1) {
    MailApp.sendEmail({ to: to, subject: "You're locked in. Welcome to LockedIn 200", body: acceptanceEmail_(get('name'), get('phone')), name: SETTINGS.coachName + ' | LockedIn' });
    sent = 'Accepted';
  } else if (status === 'Rejected' && SETTINGS.sendRejectionEmail && already.indexOf('Rejected') === -1) {
    MailApp.sendEmail({ to: to, subject: 'Your LockedIn 200 application', body: rejectionEmail_(get('name')), name: SETTINGS.coachName + ' | LockedIn' });
    sent = 'Rejected';
  }
  if (sent && emailedCell) {
    emailedCell.setValue((already ? already + '; ' : '') + sent + ' email ' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'dd MMM yyyy HH:mm'));
  }
}

function acceptanceEmail_(name, phone) {
  return [
    'Hi ' + firstName_(name) + ',',
    '',
    'You applied to be one of the five. You made it.',
    '',
    "I've picked you to run these 200 days alongside me with free coaching: your training plan, your diet structure and direct accountability from me, every day.",
    '',
    'Next step: reply to this email with "I AM LOCKED IN" within ' + SETTINGS.confirmWithinHours + ' hours to confirm your spot. If I don\'t hear back by then, the spot goes to the next person on the list.',
    '',
    'Once you confirm, I\'ll message you on WhatsApp' + (phone ? ' (' + phone + ')' : '') + ' with your onboarding.',
    '',
    'Follow the journey on Instagram: ' + SETTINGS.instagramHandle + ' (' + SETTINGS.instagramUrl + ')',
    '',
    "Let's work.",
    SETTINGS.coachName,
    'LockedIn 200',
  ].join('\n');
}

function rejectionEmail_(name) {
  return [
    'Hi ' + firstName_(name) + ',',
    '',
    'Thank you for applying to LockedIn 200. I read every application myself, and choosing only five was hard.',
    '',
    "You weren't picked this time. That isn't the end of it. If one of the five drops out, I'll look at the rest of the list again.",
    '',
    'Everything I do over the 200 days is shared free, every day, on Instagram: ' + SETTINGS.instagramHandle + '. Run it alongside me and tag #LockedIn200.',
    '',
    SETTINGS.coachName,
    'LockedIn 200',
  ].join('\n');
}

// ---------- One-time setup ----------
function setup() {
  const ss = ss_();
  const sh = sheet_();
  sh.setName('Applications');

  // Make sure the review columns exist.
  const headers = headers_(sh);
  MANUAL_COLUMNS.forEach(function (h) { if (headers.indexOf(h) === -1) headers.push(h); });
  sh.getRange(1, 1, 1, headers.length).setValues([headers]);

  sh.setFrozenRows(1);
  sh.setFrozenColumns(Math.min(7, headers.length));
  sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#0a0a0b').setFontColor('#ff4d1a');

  const statusCol = headers.indexOf('status') + 1;
  sh.getRange(2, statusCol, 1000, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build()
  );

  const tierCol = headers.indexOf('tier') + 1;
  if (tierCol > 0) {
    const range = sh.getRange(2, tierCol, 1000, 1);
    sh.setConditionalFormatRules([
      SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('PRIORITY').setBackground('#ff4d1a').setFontColor('#ffffff').setRanges([range]).build(),
      SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('CONSIDER').setBackground('#e9b866').setRanges([range]).build(),
      SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('LOW').setFontColor('#8b877f').setRanges([range]).build(),
    ]);
  }

  // Install the edit trigger that sends acceptance emails (only once).
  const exists = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'onStatusEdit'; });
  if (!exists) ScriptApp.newTrigger('onStatusEdit').forSpreadsheet(ss).onEdit().create();

  // Touch MailApp so Google asks for the email permission during setup.
  MailApp.getRemainingDailyQuota();
}
