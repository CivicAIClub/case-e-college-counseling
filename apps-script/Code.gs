/**
 * Code.gs
 *
 * What this file does: it is the part of the tool that talks to Google. It
 * adds the Profile Builder menu, runs Check my data and Build profiles, reads
 * the tabs, turns questionnaire cells into text, reads and converts PDFs,
 * finds and makes folders, draws and rebuilds the profile Docs, hashes the
 * fingerprints, keeps an eye on the clock, and writes the tool's own tabs.
 *
 * Why it's built this way:
 *   - Every decision (which column, whose PDF, what goes in a Doc) is made by
 *     the other files, which use no Google services and are tested directly.
 *     This file only carries those decisions out.
 *   - Every write to the Sheet goes through four helpers, each allowed to
 *     write only its own tabs: writeTab_ (Problems), upsertRows_ (Profiles
 *     built, PDFs read), createTabOnce_ (Settings) and appendRunLog_ (Run log).
 *     The safety test checks that no other code writes to a sheet.
 *   - The tool never shares, deletes, trashes, renames or moves the
 *     counselor's files. It only reads PDFs, adds text copies in its own
 *     folder, makes missing student folders, and adds or rebuilds its own
 *     profile Docs. The only content it ever removes is the part of its own
 *     profile Doc above "My notes".
 *   - One failure never sinks a run: each PDF and each student is handled in
 *     its own try/catch, and a failure is listed as Skipped with a reason.
 */

// ---------------------------------------------------------------- the menu

/**
 * Adds the Profile Builder menu when the Sheet opens.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Profile Builder")
    .addItem("Check my data", "checkMyData")
    .addItem("Build profiles", "buildProfiles")
    .addSeparator()
    .addItem("Make practice data (demo)", "makePracticeData")
    .addToUi();
}

/**
 * Menu item: checks Settings, the questionnaire and the PDF folder without
 * converting anything or writing anything to Drive, and lists every problem it
 * can see.
 */
function checkMyData() {
  return runMenuItem_("Check my data", checkMyDataRun_);
}

/**
 * Menu item: builds or updates one profile Doc per student on your list.
 */
function buildProfiles() {
  return runMenuItem_("Build profiles", buildProfilesRun_);
}

// ------------------------------------------------------------- run plumbing

/**
 * The time now, in milliseconds. The only place Code.gs reads the clock, so
 * the tests can replace it.
 */
function nowMs_() {
  return new Date().getTime();
}

/**
 * A fresh record of one run: what it counted, the problems it found and how
 * it ended.
 */
function newRun_(label) {
  return {
    label: label,
    startMs: nowMs_(),
    cfg: null,
    problems: [],
    runOnlyProblems: [],
    finalProblems: null,
    counts: { onList: 0, reached: 0, created: 0, updated: 0, unchanged: 0, skipped: 0, pdfs: 0, converted: 0, newFolders: 0 },
    stoppedEarly: false,
    outcome: "Finished"
  };
}

/**
 * Runs one menu item: makes Settings if it's missing, does the job, writes the
 * Problems tab and a Run log row, and shows a plain-English message. Errors
 * become a plain-English message too (the details go to the log, never to
 * the person).
 */
function runMenuItem_(label, work) {
  var run = newRun_(label);
  var message;
  try {
    createTabOnce_(TAB_SETTINGS, settingsRows_());
    message = work(run);
  } catch (err) {
    if (err && err.isStop) {
      run.finalProblems = sortProblems_(run.problems.concat([makeProblem_("Stop", err.where, err.problem, err.todo)]));
      run.outcome = "Stopped: " + err.problem;
      message = "Stopped. " + err.problem + " " + err.todo;
    } else {
      console.error(label + " failed: " + (err && err.stack ? err.stack : String(err)));
      var reason = plainErrorText_(err);
      run.finalProblems = sortProblems_(run.problems.concat([makeProblem_("Stop", label, "Something went wrong: " + reason,
        "Try again. If it keeps happening, tell the club what you clicked and what this said, using made-up names.")]));
      run.outcome = "Stopped: something went wrong";
      message = label + " stopped because something went wrong: " + reason + " Nothing was deleted or shared. Try again; if it keeps happening, tell the club what you clicked, using made-up names.";
    }
  }
  var problems = run.finalProblems || sortProblems_(run.problems);
  run.problemCount = problems.length;
  try {
    writeProblems_(problems);
    appendRunLog_(runLogRow_(run));
  } catch (writeErr) {
    console.error("Writing Problems or Run log failed: " + (writeErr && writeErr.stack ? writeErr.stack : String(writeErr)));
    message += " (The Problems tab or the Run log couldn't be written: " + plainErrorText_(writeErr) + ")";
  }
  showMessage_(message);
  return message;
}

/**
 * The first line of an error's message, ending with a period, for showing to a
 * person (no stack traces).
 */
function plainErrorText_(err) {
  var text = String(err && err.message ? err.message : err).split("\n")[0].replace(/^\s+|\s+$/g, "");
  if (!text) text = "an unknown error";
  return /[.!?]$/.test(text) ? text : text + ".";
}

/**
 * Shows a message box in the Sheet.
 */
function showMessage_(message) {
  var ui = SpreadsheetApp.getUi();
  ui.alert("Profile Builder", message, ui.ButtonSet.OK);
}

/**
 * True once the run has gone on longer than Stop after (seconds).
 */
function overTime_(run) {
  var seconds = run.cfg ? run.cfg.stopAfterSeconds : 270;
  return nowMs_() - run.startMs > seconds * 1000;
}

/**
 * Formats a time in the script's time zone.
 */
function formatTime_(ms, pattern) {
  return Utilities.formatDate(new Date(ms), Session.getScriptTimeZone(), pattern);
}

/**
 * The Run log row for a run.
 */
function runLogRow_(run) {
  var c = run.counts;
  return [formatTime_(run.startMs, "yyyy-MM-dd HH:mm:ss"), run.label, c.onList, c.created, c.updated, c.unchanged, c.skipped, c.pdfs, run.problemCount || 0,
    run.stoppedEarly ? "Stopped early" : run.outcome];
}

/**
 * "1 problem", "3 problems".
 */
function plural_(n, word) {
  return n + " " + word + (n === 1 ? "" : "s");
}

// ------------------------------------------------------------ reading tabs

/**
 * Turns one cell into text. getValues returns numbers, booleans and Dates
 * too: Dates become yyyy-MM-dd in the script's time zone, everything else
 * goes through String().
 */
function cellText_(value) {
  if (value === null || value === undefined) return "";
  if (Object.prototype.toString.call(value) === "[object Date]") {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  return String(value);
}

/**
 * Reads a whole tab with one getValues and turns every cell into text.
 * Returns null when there's no such tab, and [] when it's empty.
 */
function readTabText_(name) {
  var sheet = SpreadsheetApp.getActive().getSheetByName(name);
  if (!sheet) return null;
  if (sheet.getLastRow() === 0 || sheet.getLastColumn() === 0) return [];
  var values = sheet.getDataRange().getValues();
  var out = [];
  for (var r = 0; r < values.length; r++) {
    var row = [];
    for (var c = 0; c < values[r].length; c++) row.push(cellText_(values[r][c]));
    out.push(row);
  }
  return out;
}

/**
 * Reads the Settings tab into a config object (see Config.gs).
 */
function readSettingsConfig_() {
  var rows = readTabText_(TAB_SETTINGS);
  return readConfig_(rows && rows.length ? rows : settingsRows_());
}

/**
 * Reads the questionnaire tab into students (see Questionnaire.gs). Stops the
 * run with a plain-English message when the tab is missing or empty.
 */
function readQuestionnaire_(cfg) {
  var values = readTabText_(cfg.questionnaireTab);
  if (values === null) {
    throw stopError_("Settings: Questionnaire tab", "There's no tab named \"" + cfg.questionnaireTab + "\" in this Sheet.",
      "Import the questionnaire export as a new tab (File > Import > Insert new sheet) and put its name under Questionnaire tab in Settings. To practice first, run Make practice data (demo) in a new, empty Sheet.");
  }
  var hasHeader = false;
  if (values.length) {
    for (var i = 0; i < values[0].length; i++) if (cleanText_(values[0][i])) hasHeader = true;
  }
  if (!hasHeader) {
    throw stopError_("Questionnaire", "The \"" + cfg.questionnaireTab + "\" tab is empty.",
      "Import the questionnaire export into it (row 1 is the header, one row per student), then run again.");
  }
  return readStudents_(values, cfg);
}

/**
 * Reads one of the tool's own tabs (Profiles built or PDFs read) into a map
 * from its key (cleaned) to an object with one field per column.
 */
function readTrackingTab_(name, header, fields, keyField) {
  var rows = readTabText_(name) || [];
  var map = {};
  if (!rows.length) return map;
  var positions = [];
  for (var f = 0; f < header.length; f++) {
    var at = rows[0].indexOf(header[f]);
    positions.push(at >= 0 ? at : f);
  }
  for (var r = 1; r < rows.length; r++) {
    var item = {};
    for (var k = 0; k < fields.length; k++) item[fields[k]] = positions[k] < rows[r].length ? rows[r][positions[k]] : "";
    var key = trackingKey_(name, item[keyField]);
    if (key && !map.hasOwnProperty(key)) map[key] = item;
  }
  return map;
}

/**
 * The key a row of one of the tool's own tabs is found by. Student keys are
 * compared ignoring case and spaces (like the questionnaire); PDF links
 * exactly, because Drive IDs are case-sensitive.
 */
function trackingKey_(tabName, value) {
  var text = cellText_(value);
  return tabName === TAB_PDFS ? text.replace(/^\s+|\s+$/g, "") : cleanText_(text);
}

var PROFILE_FIELDS = ["key", "name", "docLink", "folderLink", "fingerprint", "lastBuilt", "status", "problems"];
var PDF_FIELDS = ["link", "name", "lastUpdated", "textLink", "studentKey", "studentName", "layout", "commentsFound", "status"];

/**
 * The Profiles built tab, by student key.
 */
function readProfileRows_() {
  return readTrackingTab_(TAB_PROFILES, PROFILES_HEADER, PROFILE_FIELDS, "key");
}

/**
 * The PDFs read tab, by PDF link.
 */
function readPdfRows_() {
  return readTrackingTab_(TAB_PDFS, PDFS_HEADER, PDF_FIELDS, "link");
}

// ----------------------------------------------------------- write helpers

/**
 * Text that starts with =, +, - or @ gets a leading apostrophe, so Sheets
 * never treats a student's answer as a formula.
 */
function safeCell_(value) {
  var text = cellText_(value);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

/**
 * Pads every row to the same width (at least minWidth) and makes every cell
 * safe text, ready for one setValues.
 */
function padRows_(rows, minWidth) {
  var width = minWidth || 1;
  for (var i = 0; i < rows.length; i++) if (rows[i].length > width) width = rows[i].length;
  var out = [];
  for (var r = 0; r < rows.length; r++) {
    var row = [];
    for (var c = 0; c < width; c++) row.push(c < rows[r].length ? safeCell_(rows[r][c]) : "");
    out.push(row);
  }
  return out;
}

/**
 * Writes the Problems tab: clears it (values and formats) and writes it again
 * with one setValues, making it if it's missing. Throws for any other tab.
 */
function writeTab_(name, rows) {
  if (name !== TAB_PROBLEMS) throw new Error("writeTab_ only writes the " + TAB_PROBLEMS + " tab, not \"" + name + "\".");
  var ss = SpreadsheetApp.getActive();
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  sheet.clear();
  var grid = padRows_(rows, 1);
  if (grid.length) sheet.getRange(1, 1, grid.length, grid[0].length).setValues(grid);
}

/**
 * Updates rows of Profiles built or PDFs read in place: a row with the same
 * key is replaced, a new key is added at the bottom. Never deletes a row. The
 * tab is read with one getValues and written with one setValues, as plain
 * text so IDs like 00123 keep their zeros. Throws for any other tab.
 */
function upsertRows_(name, keyColumn, rows) {
  if (name !== TAB_PROFILES && name !== TAB_PDFS) throw new Error("upsertRows_ only writes the " + TAB_PROFILES + " and " + TAB_PDFS + " tabs, not \"" + name + "\".");
  var header = name === TAB_PROFILES ? PROFILES_HEADER : PDFS_HEADER;
  var keyIndex = header.indexOf(keyColumn);
  if (keyIndex < 0) throw new Error("upsertRows_: " + name + " has no column called \"" + keyColumn + "\".");
  var ss = SpreadsheetApp.getActive();
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  var existing = sheet.getLastRow() > 0 ? sheet.getDataRange().getValues() : [];
  var table = [header.slice()];
  var where = {};
  for (var r = 1; r < existing.length; r++) {
    table.push(existing[r].slice());
    var oldKey = trackingKey_(name, existing[r][keyIndex]);
    if (oldKey && !where.hasOwnProperty(oldKey)) where[oldKey] = table.length - 1;
  }
  for (var n = 0; n < rows.length; n++) {
    var key = trackingKey_(name, rows[n][keyIndex]);
    if (where.hasOwnProperty(key)) {
      table[where[key]] = rows[n];
    } else {
      table.push(rows[n]);
      where[key] = table.length - 1;
    }
  }
  var grid = padRows_(table, header.length);
  var range = sheet.getRange(1, 1, grid.length, grid[0].length);
  range.setNumberFormat("@");
  range.setValues(grid);
}

/**
 * Makes the Settings tab with its defaults, once. Does nothing if it exists.
 * Throws for any other tab.
 */
function createTabOnce_(name, rows) {
  if (name !== TAB_SETTINGS) throw new Error("createTabOnce_ only makes the " + TAB_SETTINGS + " tab, not \"" + name + "\".");
  var ss = SpreadsheetApp.getActive();
  if (ss.getSheetByName(name)) return false;
  var sheet = ss.insertSheet(name);
  var grid = padRows_(rows, 1);
  sheet.getRange(1, 1, grid.length, grid[0].length).setValues(grid);
  return true;
}

/**
 * Adds one row to the Run log (making it, with its header, if it's missing).
 * Never clears it.
 */
function appendRunLog_(row) {
  var ss = SpreadsheetApp.getActive();
  var sheet = ss.getSheetByName(TAB_RUN_LOG) || ss.insertSheet(TAB_RUN_LOG);
  var rows = sheet.getLastRow() === 0 ? [RUN_LOG_HEADER, row] : [row];
  var grid = padRows_(rows, RUN_LOG_HEADER.length);
  sheet.getRange(sheet.getLastRow() + 1, 1, grid.length, grid[0].length).setValues(grid);
}

/**
 * The Problems tab: a header, then one row per problem.
 */
function writeProblems_(problems) {
  var rows = [PROBLEMS_HEADER];
  for (var i = 0; i < problems.length; i++) rows.push([problems[i].severity, problems[i].where, problems[i].problem, problems[i].todo]);
  writeTab_(TAB_PROBLEMS, rows);
}

// ---------------------------------------------------------------- Drive

/**
 * Pulls a Drive ID out of a link: the part after /folders/ or /d/ (up to ? or
 * /), or an id= parameter. A bare ID is accepted too.
 */
function idFromLink_(link) {
  var text = String(link || "").replace(/^\s+|\s+$/g, "");
  var m = /\/folders\/([^\/?#]+)/.exec(text) || /\/d\/([^\/?#]+)/.exec(text) || /[?&]id=([^&#]+)/.exec(text);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]+$/.test(text) ? text : "";
}

/**
 * Opens a folder from its link in Settings. A blank link or a link that
 * doesn't open stops the run with a plain-English message.
 */
function openSettingFolder_(link, settingKey) {
  if (!String(link || "").replace(/\s+/g, "")) {
    throw stopError_("Settings: " + settingKey, "The " + settingKey + " link in Settings is blank.",
      "Paste the folder's link under " + settingKey + " in Settings. To practice first, run Make practice data (demo) in a new, empty Sheet.");
  }
  var folder = null;
  try {
    var id = idFromLink_(link);
    if (id) {
      folder = DriveApp.getFolderById(id);
      folder.getName();
      if (folder.isTrashed()) folder = null;
    }
  } catch (err) {
    folder = null;
  }
  if (!folder) {
    throw stopError_("Settings: " + settingKey, "Couldn't open the " + settingKey + " link in Settings.",
      "Check the link, and that your account can open that folder.");
  }
  return folder;
}

/**
 * Lists the PDF folder: the PDFs directly in it (sorted by name, then link),
 * how many other files and subfolders were ignored (not counting the tool's
 * own text copies folder), and that folder if it exists.
 */
function listPdfFolder_(folder) {
  var pdfs = [];
  var ignored = 0;
  var textFolder = null;
  var files = folder.getFiles();
  while (files.hasNext()) {
    var f = files.next();
    if (f.isTrashed()) continue;
    if (f.getMimeType() !== MimeType.PDF) { ignored++; continue; }
    pdfs.push({
      file: f,
      name: f.getName(),
      link: f.getUrl(),
      lastUpdated: String(f.getLastUpdated().getTime()),
      size: f.getSize()
    });
  }
  var folders = folder.getFolders();
  while (folders.hasNext()) {
    var sub = folders.next();
    if (sub.isTrashed()) continue;
    if (!textFolder && sub.getName() === TEXT_COPIES_FOLDER_NAME) textFolder = sub;
    else ignored++;
  }
  pdfs.sort(function (a, b) {
    if (a.name !== b.name) return a.name < b.name ? -1 : 1;
    return a.link < b.link ? -1 : (a.link > b.link ? 1 : 0);
  });
  return { pdfs: pdfs, ignored: ignored, textFolder: textFolder };
}

/**
 * The student folders: every direct subfolder of the Student folders folder,
 * sorted by name. Only their names are read; nothing inside them is opened.
 */
function listStudentFolders_(parent) {
  var list = [];
  var it = parent.getFolders();
  while (it.hasNext()) {
    var f = it.next();
    if (f.isTrashed()) continue;
    list.push({ folder: f, name: f.getName(), link: f.getUrl() });
  }
  list.sort(function (a, b) {
    if (a.name !== b.name) return a.name < b.name ? -1 : 1;
    return a.link < b.link ? -1 : (a.link > b.link ? 1 : 0);
  });
  return list;
}

/**
 * Folder helper: makes the text copies folder inside the PDF folder, once, so
 * the copies are seen only by people who can see the PDFs.
 */
function makeTextCopiesFolder_(pdfFolder) {
  return pdfFolder.createFolder(TEXT_COPIES_FOLDER_NAME);
}

/**
 * Folder helper: makes a missing student folder inside Student folders.
 */
function makeStudentFolder_(parent, name) {
  return parent.createFolder(name);
}

/**
 * Makes a Google Doc copy of a PDF with text recognition (the Drive advanced
 * service), in the text copies folder, and reads its text. The PDF itself is
 * only read.
 */
function convertPdf_(run, state, pdf) {
  if (!state.textFolder) state.textFolder = makeTextCopiesFolder_(state.pdfFolder);
  var made = Drive.Files.create(
    { name: pdf.name + " (text)", mimeType: MimeType.GOOGLE_DOCS, parents: [state.textFolder.getId()] },
    pdf.file.getBlob(),
    { ocrLanguage: "en", supportsAllDrives: true }
  );
  run.counts.converted++;
  var text = DocumentApp.openById(made.id).getBody().getText();
  return { textLink: DriveApp.getFileById(made.id).getUrl(), text: text };
}

/**
 * Reads the text of an existing text copy. Returns null when it can't be
 * opened or is in the trash (someone deleted it).
 */
function readTextCopy_(textLink) {
  var id = idFromLink_(textLink);
  if (!id) return null;
  try {
    if (DriveApp.getFileById(id).isTrashed()) return null;
    return DocumentApp.openById(id).getBody().getText();
  } catch (err) {
    return null;
  }
}

/**
 * "ok" when the Doc behind a link exists and isn't trashed, "gone" otherwise.
 * Doesn't open the Doc.
 */
function docState_(link) {
  var id = idFromLink_(link);
  if (!id) return "gone";
  try {
    return DriveApp.getFileById(id).isTrashed() ? "gone" : "ok";
  } catch (err) {
    return "gone";
  }
}

/**
 * Google Docs in a folder with a given name (not trashed).
 */
function docsNamed_(folder, name) {
  var out = [];
  var it = folder.getFilesByName(name);
  while (it.hasNext()) {
    var f = it.next();
    if (!f.isTrashed() && f.getMimeType() === MimeType.GOOGLE_DOCS) out.push(f);
  }
  return out;
}

/**
 * SHA-256 of a text as hex. computeDigest gives signed bytes (-128 to 127),
 * so each is masked with 0xff and padded to two digits.
 */
function sha256Hex_(text) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8);
  var hex = "";
  for (var i = 0; i < bytes.length; i++) {
    var b = (bytes[i] & 0xff).toString(16);
    hex += b.length === 1 ? "0" + b : b;
  }
  return hex;
}

// ----------------------------------------------------------------- Docs

/**
 * The Doc heading for each outline block type.
 */
function headingFor_(type) {
  var H = DocumentApp.ParagraphHeading;
  if (type === "title") return H.TITLE;
  if (type === "h1") return H.HEADING1;
  if (type === "h2") return H.HEADING2;
  if (type === "h3") return H.HEADING3;
  return H.NORMAL;
}

/**
 * The text a block is drawn with. The marker line gets the date here.
 */
function blockText_(block, dateText) {
  return block.type === "marker" ? markerText_(dateText) : block.text;
}

/**
 * Sets a paragraph's heading, bold and link explicitly, because an inserted
 * paragraph can pick up the formatting of the paragraph next to it.
 */
function styleParagraph_(paragraph, block) {
  paragraph.setHeading(headingFor_(block.type));
  if (paragraph.getText()) {
    var text = paragraph.editAsText();
    text.setBold(block.type === "bold");
    text.setLinkUrl(block.link ? block.link : null);
  }
}

/**
 * The Doc body's children as { type, heading, text }, for planRebuild.
 */
function docChildren_(doc) {
  var body = doc.getBody();
  var out = [];
  for (var i = 0; i < body.getNumChildren(); i++) {
    var child = body.getChild(i);
    var type = String(child.getType());
    var heading = "";
    var text = "";
    if (type === "PARAGRAPH") {
      heading = String(child.asParagraph().getHeading());
      text = child.asParagraph().getText();
    } else if (type === "LIST_ITEM") {
      heading = String(child.asListItem().getHeading());
      text = child.asListItem().getText();
    }
    out.push({ type: type, heading: heading, text: text });
  }
  return out;
}

/**
 * Makes a new profile Doc: appends the outline, then the My notes heading and
 * one empty paragraph, and then removes the empty paragraph Google starts
 * every new Doc with. One of only two places allowed to remove anything.
 * Returns the new Doc's { id, url }, read before the Doc is closed (a closed
 * Doc can't be used again without opening it).
 */
function newProfileDoc_(name, blocks, dateText) {
  var doc = DocumentApp.create(name);
  var made = { id: doc.getId(), url: doc.getUrl() };
  var body = doc.getBody();
  var starter = body.getChild(0);
  for (var i = 0; i < blocks.length; i++) {
    styleParagraph_(body.appendParagraph(blockText_(blocks[i], dateText)), blocks[i]);
  }
  styleParagraph_(body.appendParagraph(MY_NOTES_HEADING), block_("h1", MY_NOTES_HEADING));
  styleParagraph_(body.appendParagraph(""), block_("text", ""));
  body.removeChild(starter);
  doc.saveAndClose();
  return made;
}

/**
 * Moves a Doc the tool just made into the student's folder, so it gets that
 * folder's access. The only place the tool moves anything, and only its own
 * new Docs.
 */
function placeNewDoc_(docId, folder) {
  DriveApp.getFileById(docId).moveTo(folder);
}

/**
 * Rebuilds a profile Doc: removes every child above My notes (planRebuild
 * counted them) and inserts the new outline at the top. My notes and
 * everything under it stay exactly as they were. One of only two places
 * allowed to remove anything.
 */
function rewriteAboveMyNotes_(doc, removeCount, blocks, dateText) {
  var body = doc.getBody();
  for (var i = 0; i < removeCount; i++) body.removeChild(body.getChild(0));
  for (var j = 0; j < blocks.length; j++) {
    styleParagraph_(body.insertParagraph(j, blockText_(blocks[j], dateText)), blocks[j]);
  }
  doc.saveAndClose();
}

// ----------------------------------------------------- shared run steps

/**
 * Step 1 of both menu items: reads Settings and the questionnaire and opens
 * both folders. Stops the run with a plain-English message on a missing tab,
 * a missing required column or a folder link that doesn't open.
 */
function loadInputs_(run) {
  var cfg = readSettingsConfig_();
  run.cfg = cfg;
  for (var w = 0; w < cfg.warnings.length; w++) run.problems.push(cfg.warnings[w]);
  var q = readQuestionnaire_(cfg);
  for (var p = 0; p < q.problems.length; p++) run.problems.push(q.problems[p]);
  var pdfFolder = openSettingFolder_(cfg.pdfFolderLink, "PDF folder");
  var studentRoot = openSettingFolder_(cfg.studentFoldersLink, "Student folders");
  var byKey = {};
  for (var s = 0; s < q.students.length; s++) byKey[q.students[s].keyNorm] = q.students[s];
  var onList = [];
  for (var o = 0; o < q.students.length; o++) if (q.students[o].onList) onList.push(q.students[o]);
  run.counts.onList = onList.length;
  return {
    cfg: cfg, q: q, students: q.students, studentsByKey: byKey, onList: onList,
    pdfFolder: pdfFolder, studentRoot: studentRoot, texts: {}
  };
}

/**
 * Problems about one PDF, for the Problems tab and its Status cell.
 */
function pdfProblem_(kind, pdfName, detail) {
  if (kind === "unknown") {
    return makeProblem_("Skipped", pdfName, pdfName + ": couldn't tell whose report card this is. Skipped.", "Rename it to include the student's name and run again.");
  }
  if (kind === "nobody") {
    return makeProblem_("Skipped", pdfName, pdfName + ": the name inside it (" + detail + ") doesn't match anyone in the questionnaire. Skipped.",
      "If this student should be on your list, check how their name is spelled in the questionnaire, then run again. Otherwise leave it.");
  }
  if (kind === "several") {
    return makeProblem_("Skipped", pdfName, pdfName + ": the name inside it (" + detail + ") matches more than one student. Skipped.",
      "Rename it to include the student's Student ID, then run again.");
  }
  if (kind === "empty") {
    return makeProblem_("Skipped", pdfName, pdfName + ": no text could be read from this PDF. It may be a scan; open it and check.",
      "If it's blank or a scan, download it again from Sundial, then run Build profiles again.");
  }
  if (kind === "layout") {
    return makeProblem_("Check", pdfName, pdfName + ": the layout wasn't recognized, so its text is shown as read in " + detail + "'s profile.",
      "Check that profile against the PDF.");
  }
  if (kind === "big") {
    return makeProblem_("Check", pdfName, pdfName + " is over 2 MB, so Google may not read all of it.", "Check this student's profile against the PDF.");
  }
  if (kind === "pending") {
    return makeProblem_("Check", pdfName, pdfName + ": Build profiles will read the name inside this PDF.",
      "Nothing to do now. Renaming it to include the student's name lets the tool skip that step.");
  }
  return makeProblem_("Check", pdfName, pdfName + ": " + detail, "");
}

/**
 * A PDF record as stored in PDFs read, ready to update in place.
 */
function pdfRecordFromRow_(pdf, old) {
  return {
    pdf: pdf, link: pdf.link, name: pdf.name, lastUpdated: pdf.lastUpdated,
    textLink: old ? old.textLink : "", studentKey: "", studentName: "",
    layout: old ? old.layout : "", commentsFound: old ? old.commentsFound : "",
    howMatched: "", notOnList: false, problems: [], runOnly: [], touched: false
  };
}

/**
 * The Status cell for a PDF: its problems, or how it was matched.
 */
function pdfStatus_(rec) {
  if (rec.problems.length) {
    var lines = [];
    for (var i = 0; i < rec.problems.length; i++) lines.push(formatStoredProblem_(rec.problems[i]));
    return lines.join("\n");
  }
  if (rec.notOnList) return "Not on your list";
  if (rec.studentKey) return "OK: " + (rec.howMatched || "matched");
  return "";
}

/**
 * The PDFs read row for a record.
 */
function pdfRow_(rec) {
  return [rec.link, rec.name, rec.lastUpdated, rec.textLink, rec.studentKey, rec.studentName, rec.layout, rec.commentsFound, pdfStatus_(rec)];
}

/**
 * Records which student a PDF belongs to.
 */
function setPdfStudent_(rec, student, how) {
  rec.studentKey = student.key;
  rec.studentName = student.displayName;
  rec.howMatched = how;
  rec.notOnList = !student.onList;
}

/**
 * How a stored Status says a PDF was matched ("OK: matched by ..."), so an
 * unchanged PDF keeps saying the same thing.
 */
function storedHow_(status) {
  var m = /^OK: (.*)$/.exec(String(status || ""));
  return m ? m[1] : "matched earlier";
}

// ----------------------------------------------------------- Build profiles

/**
 * Build profiles: reads the inputs, reads the PDFs (converting new or changed
 * ones), then builds or updates each student's Doc, in questionnaire order,
 * stopping early before Google's 6-minute limit. Returns the finish message.
 */
function buildProfilesRun_(run) {
  var state = loadInputs_(run);
  var cfg = state.cfg;
  var oldPdfs = readPdfRows_();
  var oldProfiles = readProfileRows_();
  var listing = listPdfFolder_(state.pdfFolder);
  state.textFolder = listing.textFolder;
  state.folders = listStudentFolders_(state.studentRoot);
  state.folderMatches = matchFolders_(namesOf_(state.folders), state.students);

  // Step 2: every PDF.
  var records = [];
  for (var i = 0; i < listing.pdfs.length; i++) {
    var pdf = listing.pdfs[i];
    var rec;
    try {
      rec = readOnePdf_(run, state, pdf, oldPdfs[trackingKey_(TAB_PDFS, pdf.link)]);
    } catch (err) {
      console.error("PDF " + pdf.name + ": " + (err && err.stack ? err.stack : String(err)));
      rec = pdfRecordFromRow_(pdf, oldPdfs[trackingKey_(TAB_PDFS, pdf.link)]);
      rec.problems.push(makeProblem_("Skipped", pdf.name, pdf.name + ": couldn't be read (" + plainErrorText_(err).replace(/\.$/, "") + "). Skipped.",
        "Check that the file opens in Drive, then run Build profiles again."));
      rec.touched = true;
    }
    records.push(rec);
    run.counts.pdfs++;
    if (overTime_(run)) { run.stoppedEarly = true; break; }
  }

  // Step 3: every student on the list, unless the PDFs already used up the time.
  var outcomes = {};
  if (!run.stoppedEarly) {
    var byStudent = {};
    for (var r = 0; r < records.length; r++) {
      if (!records[r].studentKey) continue;
      var k = cleanText_(records[r].studentKey);
      if (!byStudent[k]) byStudent[k] = [];
      byStudent[k].push(records[r]);
    }
    for (var s = 0; s < state.onList.length; s++) {
      var student = state.onList[s];
      var outcome;
      try {
        outcome = buildOneStudent_(run, state, student, byStudent[student.keyNorm] || [], oldProfiles[student.keyNorm]);
      } catch (err2) {
        console.error("Student " + student.displayName + ": " + (err2 && err2.stack ? err2.stack : String(err2)));
        outcome = skippedOutcome_(run, student, oldProfiles[student.keyNorm], "something went wrong",
          makeProblem_("Skipped", student.displayName, student.displayName + ": something went wrong building this profile (" + plainErrorText_(err2).replace(/\.$/, "") + "). Skipped.",
            "Run Build profiles again. If it keeps happening, tell the club what this said, using made-up names."), null, null);
      }
      outcomes[student.keyNorm] = outcome;
      run.counts.reached++;
      run.counts[outcome.count]++;
      if (overTime_(run)) { run.stoppedEarly = true; break; }
    }
  }

  // Write everything once, at the end (or when stopping early).
  var pdfRows = [];
  for (var w = 0; w < records.length; w++) pdfRows.push(pdfRow_(records[w]));
  if (pdfRows.length) upsertRows_(TAB_PDFS, "PDF link", pdfRows);
  var profileRows = [];
  for (var o = 0; o < state.onList.length; o++) {
    if (outcomes[state.onList[o].keyNorm]) profileRows.push(outcomes[state.onList[o].keyNorm].row);
  }
  if (profileRows.length) upsertRows_(TAB_PROFILES, "Student key", profileRows);

  run.finalProblems = assembleProblems_(run, state, listing, records, oldPdfs, outcomes, oldProfiles);
  return buildFinishMessage_(run, state, listing);
}

/**
 * The names of a list of folders.
 */
function namesOf_(folders) {
  var names = [];
  for (var i = 0; i < folders.length; i++) names.push(folders[i].name);
  return names;
}

/**
 * Step 2 for one PDF: works out whose it is (its recorded student if it hasn't
 * changed, else its file name, else the name inside it), converts it only
 * when it's new or changed and belongs to a student on the list or its file
 * name doesn't say whose it is, and notes its layout and comment count.
 */
function readOnePdf_(run, state, pdf, old) {
  var changed = !old || String(old.lastUpdated) !== pdf.lastUpdated;
  var rec = pdfRecordFromRow_(pdf, changed ? null : old);
  rec.touched = true;
  var recorded = !changed && old.studentKey ? state.studentsByKey[cleanText_(old.studentKey)] : null;
  if (recorded) {
    // Unchanged and already matched: keep what was recorded, read nothing.
    setPdfStudent_(rec, recorded, storedHow_(old.status));
    if (!rec.notOnList) rec.problems = parseStoredProblems_(old.status, pdf.name);
    return rec;
  }
  var byName = matchPdfFileName_(pdf.name, state.students);
  var student = byName.index >= 0 ? state.students[byName.index] : null;
  if (student) setPdfStudent_(rec, student, "matched by " + byName.how);
  if (student && !student.onList) return rec;

  var text = pdfText_(run, state, rec);
  if (!/\S/.test(text)) {
    rec.layout = "empty";
    rec.commentsFound = 0;
    rec.problems.push(pdfProblem_("empty", pdf.name));
    return rec;
  }
  if (!student) {
    var inside = matchPdfText_(text, state.students);
    if (inside.index < 0) {
      rec.problems.push(inside.reason === "no name" ? pdfProblem_("unknown", pdf.name) : pdfProblem_(inside.reason === "none" ? "nobody" : "several", pdf.name, inside.name));
      return rec;
    }
    student = state.students[inside.index];
    setPdfStudent_(rec, student, "matched by the name inside it");
    if (!student.onList) return rec;
  }
  var items = splitComments(text);
  rec.layout = items ? "recognized" : "not recognized";
  rec.commentsFound = items ? items.length : 0;
  if (!items) rec.problems.push(pdfProblem_("layout", pdf.name, student.displayName));
  if (pdf.size > MAX_GOOD_PDF_BYTES) rec.problems.push(pdfProblem_("big", pdf.name));
  return rec;
}

/**
 * A PDF's text: from this run's memory, else its text copy, else a new text
 * copy (a run-only Check problem says so when an old copy couldn't be opened).
 */
function pdfText_(run, state, rec) {
  if (state.texts.hasOwnProperty(rec.link)) return state.texts[rec.link];
  var text = rec.textLink ? readTextCopy_(rec.textLink) : null;
  if (text === null) {
    if (rec.textLink) {
      run.runOnlyProblems.push(makeProblem_("Check", rec.name, rec.name + ": its text copy couldn't be opened (it may have been deleted), so a new one was made.", "Nothing to do."));
    }
    var made = convertPdf_(run, state, rec.pdf);
    rec.textLink = made.textLink;
    text = made.text;
    rec.touched = true;
  }
  state.texts[rec.link] = text;
  return text;
}

/**
 * The result for a student who was skipped: their row (with no fingerprint, so
 * they're tried again next time) and their problems.
 */
function skippedOutcome_(run, student, old, why, problem, docLink, folderLink) {
  var problems = problem ? [problem] : [];
  return {
    count: "skipped",
    problems: problems,
    row: [student.key, student.displayName, docLink || (old ? old.docLink : ""), folderLink || (old ? old.folderLink : ""), "",
      old ? old.lastBuilt : "", "skipped: " + why, storedProblemsCell_(problems)]
  };
}

/**
 * Problems as stored in one cell, one per line.
 */
function storedProblemsCell_(problems) {
  var lines = [];
  for (var i = 0; i < problems.length; i++) lines.push(formatStoredProblem_(problems[i]));
  return lines.join("\n");
}

/**
 * Step 3 for one student: unchanged students are skipped without opening
 * their Doc; otherwise their folder is found or made, their Doc is found,
 * taken over or made, and the outline is drawn into it.
 */
function buildOneStudent_(run, state, student, pdfRecords, old) {
  var cfg = state.cfg;
  var name = student.displayName;
  var fpPdfs = [];
  for (var i = 0; i < pdfRecords.length; i++) fpPdfs.push({ link: pdfRecords[i].link, lastUpdated: pdfRecords[i].lastUpdated, name: pdfRecords[i].name });
  var fingerprint = sha256Hex_(fingerprintInput(student, fpPdfs, cfg));
  var docAlive = old && old.docLink ? docState_(old.docLink) : "none";
  if (old && old.fingerprint === fingerprint && docAlive === "ok") {
    return {
      count: "unchanged",
      problems: parseStoredProblems_(old.problems, name),
      row: [student.key, name, old.docLink, old.folderLink, old.fingerprint, old.lastBuilt, "unchanged", old.problems]
    };
  }

  // The student's folder.
  var index = state.students.indexOf(student);
  var match = state.folderMatches[index];
  if (match.status === "several") {
    return skippedOutcome_(run, student, old, "two folders match",
      makeProblem_("Skipped", name, (match.folders.length === 2 ? "Two" : countWord_(match.folders.length)) + " folders match " + name + ". Skipped; rename one.",
        "Rename the extra folder so it no longer matches (or merge them), then run again."), null, null);
  }
  if (match.status === "shared") {
    return skippedOutcome_(run, student, old, "its folder matches another student too",
      makeProblem_("Skipped", name, "The folder \"" + state.folders[match.folders[0]].name + "\" matches " + name + " and another student. Skipped.",
        "Rename that folder to the student's full name, then run again."), null, null);
  }
  var folder = match.status === "one" ? state.folders[match.folders[0]].folder : null;
  var docName = profileDocName_(student);
  var doc = null;
  var docLink = "";
  var created = false;
  if (docAlive === "ok") {
    doc = DocumentApp.openById(idFromLink_(old.docLink));
  } else if (docAlive === "gone") {
    run.runOnlyProblems.push(makeProblem_("Check", name, name + ": the profile Doc recorded in Profiles built couldn't be opened or is in the trash, so a new one was made.",
      "Nothing to do. If you wrote notes in the old Doc, find it in Drive's trash and copy them over."));
  }
  if (!doc) {
    if (!folder) {
      var folderName = newFolderName_(student, cfg.newFolderNames);
      var fits = studentsMatchingName_(folderName, state.students);
      if (fits.length !== 1 || fits[0] !== index) {
        return skippedOutcome_(run, student, old, "a new folder's name would match another student",
          makeProblem_("Skipped", name, "A folder named \"" + folderName + "\" would match more than one student, so no folder was made for " + name + ". Skipped.",
            "Make a folder for this student by hand, with a name that tells them apart (for example with their middle name), then run again."), null, null);
      }
      folder = makeStudentFolder_(state.studentRoot, folderName);
      state.folders.push({ folder: folder, name: folderName, link: folder.getUrl() });
      run.counts.newFolders++;
    }
    if (docAlive === "none") {
      var same = docsNamed_(folder, docName);
      if (same.length > 1) {
        return skippedOutcome_(run, student, old, "two Docs with its name",
          makeProblem_("Skipped", name, countWord_(same.length) + " Docs named \"" + docName + "\" are in " + name + "'s folder. Not changed.",
            "Keep one of them (rename the others), then run again."), null, folder.getUrl());
      }
      if (same.length === 1) {
        var found = DocumentApp.openById(same[0].getId());
        var hasMarker = false;
        var kids = docChildren_(found);
        for (var c = 0; c < kids.length; c++) if (isMarkerText_(kids[c].text)) hasMarker = true;
        if (!hasMarker) {
          return skippedOutcome_(run, student, old, "a Doc with its name wasn't made by the tool",
            makeProblem_("Skipped", name, "A Doc named \"" + docName + "\" is already in the folder and wasn't made by the tool. Not changed.",
              "Rename that Doc if it isn't the profile, then run again."), null, folder.getUrl());
        }
        doc = found;
      }
    }
  }

  // Check an existing Doc can be rebuilt before reading any PDF text.
  var plan = null;
  if (doc) {
    docLink = doc.getUrl();
    plan = planRebuild(docChildren_(doc));
    if (!plan.ok) {
      return skippedOutcome_(run, student, old, "its Doc can't be updated safely", rebuildRefusal_(student, plan.reason), docLink, folder ? folder.getUrl() : null);
    }
  }

  // Read the PDFs and build the outline.
  var results = [];
  for (var p = 0; p < pdfRecords.length; p++) {
    var rec = pdfRecords[p];
    var text = pdfText_(run, state, rec);
    var items = /\S/.test(text) ? splitComments(text) : null;
    var layout = !/\S/.test(text) ? "empty" : (items ? "recognized" : "not recognized");
    rec.layout = layout;
    rec.commentsFound = items ? items.length : 0;
    results.push({ name: rec.name, link: rec.link, layout: layout, comments: items, text: text });
  }
  var outline = buildOutline(student, results, cfg);
  var dateText = formatTime_(run.startMs, "MMMM d, yyyy");
  if (doc) {
    rewriteAboveMyNotes_(doc, plan.removeCount, outline.blocks, dateText);
  } else {
    var made = newProfileDoc_(docName, outline.blocks, dateText);
    placeNewDoc_(made.id, folder);
    docLink = made.url;
    created = true;
  }
  var folderLink = folder ? folder.getUrl() : (old ? old.folderLink : "");
  return {
    count: created ? "created" : "updated",
    problems: outline.problems,
    row: [student.key, name, docLink, folderLink, fingerprint, formatTime_(run.startMs, "yyyy-MM-dd HH:mm"),
      created ? "created" : "updated", storedProblemsCell_(outline.problems)]
  };
}

/**
 * The Problems tab for a run: Settings and questionnaire problems, every PDF's
 * problems (from this run, or as stored for PDFs it didn't reach), every
 * student's problems (from this run, or as stored for unchanged students and
 * students it didn't reach), and this run's one-off notes. So a problem never
 * disappears just because nothing changed.
 */
function assembleProblems_(run, state, listing, records, oldPdfs, outcomes, oldProfiles) {
  var problems = run.problems.slice();
  var byLink = {};
  for (var r = 0; r < records.length; r++) byLink[records[r].link] = records[r];
  for (var i = 0; i < listing.pdfs.length; i++) {
    var pdf = listing.pdfs[i];
    var rec = byLink[pdf.link];
    if (rec) {
      if (!rec.notOnList) problems = problems.concat(rec.problems);
    } else {
      var old = oldPdfs[trackingKey_(TAB_PDFS, pdf.link)];
      if (old && String(old.lastUpdated) === pdf.lastUpdated && old.status !== "Not on your list") problems = problems.concat(parseStoredProblems_(old.status, pdf.name));
    }
  }
  for (var s = 0; s < state.onList.length; s++) {
    var student = state.onList[s];
    var outcome = outcomes[student.keyNorm];
    if (outcome) problems = problems.concat(outcome.problems);
    else if (oldProfiles[student.keyNorm]) problems = problems.concat(parseStoredProblems_(oldProfiles[student.keyNorm].problems, student.displayName));
  }
  return sortProblems_(problems.concat(run.runOnlyProblems));
}

/**
 * Extra sentences for finish messages: blank rows, ignored items, students
 * not on the list, Settings warnings.
 */
function finishNotes_(run, state, listing) {
  var notes = [];
  if (state.cfg.onlyCounselor) notes.push("Not on your list: " + state.q.notOnList + ".");
  if (state.q.blankRows) notes.push("Skipped " + plural_(state.q.blankRows, "blank questionnaire row") + ".");
  if (listing && listing.ignored) notes.push("Ignored " + plural_(listing.ignored, "item") + " in the PDF folder that " + (listing.ignored === 1 ? "isn't a PDF" : "aren't PDFs") + ".");
  if (state.cfg.warnings.length) notes.push("Some Settings couldn't be read, so their defaults were used: see Problems.");
  return notes;
}

/**
 * The message Build profiles ends with.
 */
function buildFinishMessage_(run, state, listing) {
  var c = run.counts;
  var problemCount = run.finalProblems.length;
  var parts = [];
  if (run.stoppedEarly) {
    parts.push("Stopped early to stay under Google's 6-minute limit: built " + c.reached + " of " + c.onList + ". Run Build profiles again to carry on.");
  } else {
    parts.push("Done: " + c.created + " created, " + c.updated + " updated, " + c.unchanged + " unchanged, " + c.skipped + " skipped. " +
      plural_(c.pdfs, "PDF") + " read (" + c.converted + " turned into text this run). " +
      (problemCount ? plural_(problemCount, "problem") + ": read the Problems tab." : "No problems."));
  }
  if (c.newFolders) parts.push("New folders made: " + c.newFolders + ".");
  return parts.concat(finishNotes_(run, state, listing)).join(" ");
}

// ----------------------------------------------------------- Check my data

/**
 * Check my data: reads Settings, the questionnaire and the PDF folder; checks
 * both folder links open; matches PDFs by file name and by any text copies it
 * already has; finds each student's folder; and lists every problem it can see
 * without reading new PDFs. It converts nothing and writes nothing to Drive.
 */
function checkMyDataRun_(run) {
  var state = loadInputs_(run);
  var oldPdfs = readPdfRows_();
  var oldProfiles = readProfileRows_();
  var listing = listPdfFolder_(state.pdfFolder);
  var problems = run.problems.slice();
  var matched = 0;
  var pending = 0;
  var byStudent = {};

  for (var i = 0; i < listing.pdfs.length; i++) {
    var pdf = listing.pdfs[i];
    var old = oldPdfs[trackingKey_(TAB_PDFS, pdf.link)];
    var changed = !old || String(old.lastUpdated) !== pdf.lastUpdated;
    var student = !changed && old.studentKey ? state.studentsByKey[cleanText_(old.studentKey)] : null;
    var pdfProblems = [];
    if (student) {
      pdfProblems = parseStoredProblems_(old.status, pdf.name);
    } else {
      var byName = matchPdfFileName_(pdf.name, state.students);
      if (byName.index >= 0) {
        student = state.students[byName.index];
      } else if (!changed && old.textLink) {
        var text = readTextCopy_(old.textLink);
        if (text === null) {
          pending++;
          pdfProblems.push(pdfProblem_("pending", pdf.name));
        } else if (!/\S/.test(text)) {
          pdfProblems.push(pdfProblem_("empty", pdf.name));
        } else {
          var inside = matchPdfText_(text, state.students);
          if (inside.index >= 0) student = state.students[inside.index];
          else pdfProblems.push(inside.reason === "no name" ? pdfProblem_("unknown", pdf.name) : pdfProblem_(inside.reason === "none" ? "nobody" : "several", pdf.name, inside.name));
        }
      } else {
        pending++;
        pdfProblems.push(pdfProblem_("pending", pdf.name));
      }
    }
    if (student) {
      matched++;
      if (!student.onList) continue;
      if (!byStudent[student.keyNorm]) byStudent[student.keyNorm] = [];
      byStudent[student.keyNorm].push({ link: pdf.link, lastUpdated: pdf.lastUpdated, name: pdf.name });
    }
    if (pdf.size > MAX_GOOD_PDF_BYTES) pdfProblems.push(pdfProblem_("big", pdf.name));
    problems = problems.concat(pdfProblems);
  }

  var folders = listStudentFolders_(state.studentRoot);
  var matches = matchFolders_(namesOf_(folders), state.students);
  var wouldMake = 0;
  for (var s = 0; s < state.onList.length; s++) {
    var st = state.onList[s];
    var name = st.displayName;
    var m = matches[state.students.indexOf(st)];
    if (m.status === "several") {
      problems.push(makeProblem_("Skipped", name, (m.folders.length === 2 ? "Two" : countWord_(m.folders.length)) + " folders match " + name + ". Skipped; rename one.",
        "Rename the extra folder so it no longer matches (or merge them), then run again."));
    } else if (m.status === "shared") {
      problems.push(makeProblem_("Skipped", name, "The folder \"" + folders[m.folders[0]].name + "\" matches " + name + " and another student. Skipped.",
        "Rename that folder to the student's full name, then run again."));
    } else if (m.status === "none") {
      wouldMake++;
    }
    var mine = byStudent[st.keyNorm] || [];
    var old2 = oldProfiles[st.keyNorm];
    if (old2 && old2.fingerprint && old2.fingerprint === sha256Hex_(fingerprintInput(st, mine, state.cfg))) {
      problems = problems.concat(parseStoredProblems_(old2.problems, name));
    } else if (!mine.length && !pending) {
      problems.push(makeProblem_("Check", name, "No report card PDFs for " + name + " in the PDF folder yet.",
        "Download their end-of-term report cards from Sundial into the PDF folder, then run Build profiles again."));
    }
  }

  run.counts.pdfs = listing.pdfs.length;
  run.finalProblems = sortProblems_(problems);
  var count = run.finalProblems.length;
  var parts = ["Checked: " + plural_(state.onList.length, "student") + " on your list, " + plural_(listing.pdfs.length, "PDF") + " (" + matched + " matched), " +
    (count ? plural_(count, "problem") + ". Read the Problems tab, then run Build profiles." : "no problems. Run Build profiles next.")];
  if (wouldMake) parts.push("Build profiles will make " + plural_(wouldMake, "new student folder") + ".");
  return parts.concat(finishNotes_(run, state, listing)).join(" ");
}
