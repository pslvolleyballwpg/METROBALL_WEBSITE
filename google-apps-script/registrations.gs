/* =========================================================
   METROBALL WINNIPEG — REGISTRATIONS BACKEND (Google Sheets)
   ---------------------------------------------------------
   Paste this whole file into Extensions → Apps Script of a
   Google Sheet, then deploy it as a Web app. Full steps are
   in README.md → "Registration forms".

   1) CHANGE THE ADMIN KEY BELOW (in Google's script editor,
      not in the copy on your website). It's the password the
      Admin page uses to read, update and export sign-ups.
      Use something long, e.g. 20+ random letters and numbers.
   ========================================================= */
const ADMIN_KEY = "CHANGE-ME";

/* 2) Optional: get an email for every new sign-up. */
const NOTIFY_EMAIL = ""; // e.g. "info@metroballwpg.ca"

/* You normally don't need to change anything below. */
const FORMS = { team: "Team Registration", interest: "Team Interest", player: "Player Interest" };
const ROSTER_SHEET = "Team Rosters";
const STATUSES = ["New", "Contacted", "Approved", "Waitlist", "Declined", "Added to league"];

function doGet() {
  return json({ ok: true, service: "Metroball registrations" });
}

function doPost(e) {
  let body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, error: "Bad request" }); }
  try {
    if (body.action) {
      if (ADMIN_KEY === "CHANGE-ME" || ADMIN_KEY.length < 8) return json({ ok: false, error: "setup", message: "Change ADMIN_KEY in the Apps Script (at least 8 characters), then deploy a new version." });
      if (String(body.key || "") !== ADMIN_KEY) return json({ ok: false, error: "auth" });
      return json(adminAction(body));
    }
    return json(submit(body));
  } catch (err) {
    return json({ ok: false, error: String((err && err.message) || err) });
  }
}

/* ---------- New sign-up from the website ---------- */
function submit(b) {
  const sheetName = FORMS[b.form];
  if (!sheetName) throw new Error("Unknown form");
  if (b.website) return { ok: true, id: "" }; // spam trap

  const pairs = (Array.isArray(b.data) ? b.data : []).slice(0, 60)
    .map(p => [clean(p && p[0], 80), clean(p && p[1], 2000)])
    .filter(p => p[0] && !isReserved(p[0]));
  if (!pairs.length) throw new Error("The form was empty");

  const roster = b.form === "team" && Array.isArray(b.roster)
    ? b.roster.slice(0, 30).map(r => ({ name: clean(r.name, 120), num: clean(r.num, 4), cls: clean(r.cls, 30), origin: clean(r.origin, 120), yob: clean(r.yob, 4) }))
    : null;

  const id = (Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36)).toUpperCase();
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const rec = [["ID", id], ["Submitted", new Date()], ["Status", "New"], ["Season", clean(b.season, 80)]].concat(pairs);
    if (roster) { rec.push(["Players", roster.length]); rec.push(["Roster (JSON)", JSON.stringify(roster)]); }
    appendRecord(getSheet(ss, sheetName), rec);
    if (roster) {
      const rs = getSheet(ss, ROSTER_SHEET);
      roster.forEach(r => appendRecord(rs, [["Registration ID", id], ["Team", valueOf(pairs, "Team name")], ["Division", valueOf(pairs, "Division")],
        ["Jersey #", r.num], ["Player", r.name], ["Classification", r.cls], ["Province/region of origin", r.origin], ["Year of birth", r.yob]]));
    }
  } finally {
    lock.releaseLock();
  }

  if (NOTIFY_EMAIL) {
    try {
      const text = pairs.map(p => p[0] + ": " + p[1]).join("\n") + (roster ? "\n\nRoster:\n" + roster.map((r, i) => (i + 1) + ". " + r.name + (r.num ? " #" + r.num : "") + " · " + r.cls + " · " + r.yob).join("\n") : "");
      MailApp.sendEmail(NOTIFY_EMAIL, "New " + sheetName + ": " + (pairs[0][1] || id), text + "\n\nReference: " + id);
    } catch (err) {}
  }
  return { ok: true, id: id };
}

/* ---------- Admin page actions (need the ADMIN_KEY) ---------- */
function adminAction(b) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (b.action === "list") {
    const out = {};
    Object.keys(FORMS).forEach(k => {
      const sh = ss.getSheetByName(FORMS[k]);
      if (!sh || sh.getLastRow() < 1) { out[k] = { headers: [], rows: [] }; return; }
      const vals = sh.getDataRange().getValues();
      const headers = vals[0].map(String);
      out[k] = { headers: headers, rows: vals.slice(1).filter(r => r[0] !== "").map(r => { const o = {}; headers.forEach((h, i) => o[h] = r[i] instanceof Date ? r[i].toISOString() : r[i]); return o; }) };
    });
    return { ok: true, forms: out, sheetUrl: ss.getUrl() };
  }
  const sheetName = FORMS[b.form];
  if (!sheetName) throw new Error("Unknown form");
  const sh = ss.getSheetByName(sheetName);
  if (!sh) throw new Error("Sheet not found");
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const row = findRow(sh, b.id);
    if (!row) throw new Error("That sign-up wasn't found. It may have been deleted. Press Refresh.");
    if (b.action === "status") {
      const status = STATUSES.indexOf(b.status) >= 0 ? b.status : "New";
      sh.getRange(row, headerCol(sh, "Status")).setValue(status);
      return { ok: true };
    }
    if (b.action === "delete") {
      sh.deleteRow(row);
      const rs = ss.getSheetByName(ROSTER_SHEET);
      if (rs && rs.getLastRow() > 1) {
        const ids = rs.getRange(2, 1, rs.getLastRow() - 1, 1).getValues();
        for (let i = ids.length - 1; i >= 0; i--) if (String(ids[i][0]) === String(b.id)) rs.deleteRow(i + 2);
      }
      return { ok: true };
    }
  } finally {
    lock.releaseLock();
  }
  throw new Error("Unknown action");
}

/* ---------- Helpers ---------- */
function getSheet(ss, name) {
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); }
  return sh;
}
// adds any missing columns, then writes the row under the right headers
function appendRecord(sh, pairs) {
  let headers = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String) : [];
  const missing = pairs.map(p => p[0]).filter(h => headers.indexOf(h) < 0);
  if (missing.length) {
    sh.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
    headers = headers.concat(missing);
    sh.getRange(1, 1, 1, headers.length).setFontWeight("bold").setBackground("#0b0f2b").setFontColor("#ffffff");
    sh.setFrozenRows(1);
  }
  const row = headers.map(h => { const p = pairs.find(x => x[0] === h); return p ? p[1] : ""; });
  sh.appendRow(row);
}
function headerCol(sh, name) {
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const i = headers.indexOf(name);
  if (i < 0) throw new Error("Column not found: " + name);
  return i + 1;
}
function findRow(sh, id) {
  if (sh.getLastRow() < 2) return 0;
  const col = headerCol(sh, "ID");
  const ids = sh.getRange(2, col, sh.getLastRow() - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}
function valueOf(pairs, label) { const p = pairs.find(x => x[0] === label); return p ? p[1] : ""; }
function isReserved(h) { return ["ID", "Submitted", "Status", "Season", "Players", "Roster (JSON)"].indexOf(h) >= 0; }
// trims text and stops it being read as a spreadsheet formula
function clean(v, max) {
  let s = String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
  if (/^[=+@\t\r]/.test(s) || /^-[^\d]/.test(s)) s = "'" + s;
  return s;
}
function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
