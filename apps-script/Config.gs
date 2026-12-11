/**
 * Config.gs
 *
 * What this file does: it holds the Settings defaults, the BUILD_VERSION
 * constant, the names and column headers of the tabs the tool writes, and
 * readConfig_(), which turns the rows of the Settings tab into one config
 * object the rest of the code reads.
 *
 * Why it's separate: every other file reads settings from the one object made
 * here, so a counselor can change a keyword or a folder link in the Settings
 * tab without anyone touching code. This file uses no Google services; Code.gs
 * reads the tab and passes its rows in.
 *
 * Apps Script note: all .gs files share one global scope, so at the top level
 * we only use function declarations and var (no const, let or class).
 */

// Bump this whenever the layout of the profile Doc changes. It is part of every
// student's input fingerprint, so bumping it makes the next run rebuild every Doc.
var BUILD_VERSION = "1";

// The tabs the tool knows about. The questionnaire tab's name comes from Settings.
var TAB_SETTINGS = "Settings";
var TAB_PROFILES = "Profiles built";
var TAB_PDFS = "PDFs read";
var TAB_PROBLEMS = "Problems";
var TAB_RUN_LOG = "Run log";

// Column headers of the tabs the tool writes.
var PROFILES_HEADER = ["Student key", "Student name", "Doc link", "Folder link", "Input fingerprint", "Last built", "Status", "Problems"];
var PDFS_HEADER = ["PDF link", "PDF name", "PDF last updated", "Text copy link", "Student key", "Student name", "Layout", "Comments found", "Status"];
var PROBLEMS_HEADER = ["Severity", "Where", "Problem", "What to do"];
var RUN_LOG_HEADER = ["Time", "Menu item", "Students on list", "Created", "Updated", "Unchanged", "Skipped", "PDFs read", "Problems", "Finished or stopped early"];

// The folder the tool makes once inside the PDF folder for its text copies.
var TEXT_COPIES_FOLDER_NAME = "PDF text copies (made by the Profile Builder)";

// Google says PDFs should be 2 MB or smaller to convert well.
var MAX_GOOD_PDF_BYTES = 2 * 1024 * 1024;

// The three severities a problem can have, in the order the Problems tab lists them.
var SEVERITY_ORDER = ["Stop", "Skipped", "Check"];

/**
 * The Settings tab's rows, with their defaults and notes, in the order they
 * appear in the tab. "kind" says how a typed value is read:
 *   text      any text; blank falls back to the default with a warning
 *   optional  any text; blank is allowed and means "not set"
 *   keyword   a column keyword; blank means "don't look for this column"
 *   list      comma-separated words; blank means "none"
 *   listNeeded comma-separated words; blank falls back to the default with a warning
 *   yesNo     Yes or No
 *   onOff     On or Off
 *   folderNames  "Last, First" or "First Last"
 *   seconds   a number of seconds between 10 and 330
 * A function (not a var) so every caller gets a fresh copy it can't change for others.
 */
function settingsDefaults_() {
  return [
    { key: "Questionnaire tab", field: "questionnaireTab", kind: "text", value: "Questionnaire",
      note: "The name of the tab holding the questionnaire (a Naviance import, or a Google Form's responses tab later)." },
    { key: "Column: Student ID", field: "studentIdColumn", kind: "keyword", value: "student id",
      note: "Optional. A word found in the Student ID column's header. If both Student ID and Email exist, Student ID tells students apart." },
    { key: "Column: Email", field: "emailColumn", kind: "keyword", value: "email",
      note: "Optional. A word found in the Email column's header. A Student ID or an Email column is required." },
    { key: "Column: First name", field: "firstNameColumn", kind: "keyword", value: "first name",
      note: "A word found in the First name column's header." },
    { key: "Column: Last name", field: "lastNameColumn", kind: "keyword", value: "last name",
      note: "A word found in the Last name column's header." },
    { key: "Column: Name", field: "nameColumn", kind: "keyword", value: "student name or full name or name",
      note: "Used only when First name and Last name aren't both found. \"full name\" finds question 1. Alternatives separated by \" or \" are tried in order." },
    { key: "Column: Preferred name", field: "preferredNameColumn", kind: "keyword", value: "preferred name",
      note: "Optional. Not just \"preferred\", which question 1 and question 4 both contain." },
    { key: "Column: Grad year", field: "gradYearColumn", kind: "keyword", value: "grad year or class of",
      note: "Optional." },
    { key: "Column: Counselor", field: "counselorColumn", kind: "keyword", value: "counselor",
      note: "Optional, unless Only build for counselor is set." },
    { key: "Skip columns with", field: "skipColumns", kind: "list", value: "timestamp, date completed, completed on",
      note: "Comma-separated words. Columns whose header contains one aren't treated as questions." },
    { key: "Leave out questions with", field: "leaveOut", kind: "list", value: "",
      note: "Comma-separated words. A question whose header contains one is read but never written into any profile. Blank means every question is shown. The counseling office decides this." },
    { key: "Section separator", field: "sectionSeparator", kind: "optional", value: "|",
      note: "In a header, the part before it is the section and the part after it the question. Blank means no sections." },
    { key: "PDF folder", field: "pdfFolderLink", kind: "optional", value: "",
      note: "Link to the Drive folder of report card PDFs downloaded from Sundial." },
    { key: "Student folders", field: "studentFoldersLink", kind: "optional", value: "",
      note: "Link to the folder that holds one folder per student, for example your Class of 2028 folder." },
    { key: "New folder names", field: "newFolderNames", kind: "folderNames", value: "Last, First",
      note: "Last, First (or First Last). Used only when the tool has to make a student folder." },
    { key: "Only build for counselor", field: "onlyCounselor", kind: "optional", value: "",
      note: "Blank means every student in the questionnaire. Otherwise, text matched against the Counselor column." },
    { key: "Include midterm comments", field: "includeMidterms", kind: "yesNo", value: "No",
      note: "Yes or No. Midterm comments are usually generic, so they're left out by default." },
    { key: "Midterm words", field: "midtermWords", kind: "listNeeded", value: "midterm, mid-term, interim, progress",
      note: "Comma-separated. A term whose label contains one of these is a midterm." },
    { key: "Gemini prompt", field: "geminiPrompt", kind: "text",
      value: "Using only the teacher comments in this document, copy word for word the six to eight sentences that say the most about this student as a learner and as a person. For each one, give the course, teacher and term. Don't paraphrase, summarize or add anything.",
      note: "Shown in each profile under Standout comments, for pasting into Gemini in the Doc's side panel." },
    { key: "AI highlights", field: "aiHighlights", kind: "onOff", value: "Off",
      note: "Version 2. Has no effect in this version." },
    { key: "Cloud project ID", field: "cloudProjectId", kind: "optional", value: "",
      note: "Version 2. Set by the school's tech office." },
    { key: "Cloud region", field: "cloudRegion", kind: "text", value: "us-central1",
      note: "Version 2." },
    { key: "Gemini model", field: "geminiModel", kind: "optional", value: "",
      note: "Version 2. Set by the school's tech office." },
    { key: "Stop after (seconds)", field: "stopAfterSeconds", kind: "seconds", value: "270",
      note: "Build profiles stops after this long and asks you to run it again, to stay under Google's 6-minute limit." }
  ];
}

/**
 * The rows written into a new Settings tab: a header, then Key | Value | Note
 * for every setting.
 */
function settingsRows_() {
  var rows = [["Key", "Value", "Note"]];
  var defaults = settingsDefaults_();
  for (var i = 0; i < defaults.length; i++) {
    rows.push([defaults[i].key, defaults[i].value, defaults[i].note]);
  }
  return rows;
}

/**
 * Lowercases text, turns runs of spaces and line breaks into one space and
 * trims the ends. Used to compare keys, keywords and typed words.
 */
function cleanText_(text) {
  return String(text === null || text === undefined ? "" : text).replace(/\s+/g, " ").replace(/^ | $/g, "").toLowerCase();
}

/**
 * Splits a comma-separated setting into a list of cleaned, non-blank words.
 */
function splitList_(text) {
  var parts = String(text || "").split(",");
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var word = cleanText_(parts[i]);
    if (word) out.push(word);
  }
  return out;
}

/**
 * Reads one typed setting value by its kind. Returns { ok, value }; ok is
 * false when the value isn't allowed (the caller then uses the default).
 */
function readSettingValue_(kind, raw) {
  var text = String(raw === null || raw === undefined ? "" : raw).replace(/^\s+|\s+$/g, "");
  var word = cleanText_(text);
  if (kind === "text") return text ? { ok: true, value: text } : { ok: false };
  if (kind === "optional") return { ok: true, value: text };
  if (kind === "keyword") return { ok: true, value: word };
  if (kind === "list") return { ok: true, value: splitList_(text) };
  if (kind === "listNeeded") {
    var list = splitList_(text);
    return list.length ? { ok: true, value: list } : { ok: false };
  }
  if (kind === "yesNo") {
    if (word === "yes") return { ok: true, value: true };
    if (word === "no") return { ok: true, value: false };
    return { ok: false };
  }
  if (kind === "onOff") {
    if (word === "on") return { ok: true, value: true };
    if (word === "off") return { ok: true, value: false };
    return { ok: false };
  }
  if (kind === "folderNames") {
    var compact = word.replace(/\s*,\s*/g, ", ");
    if (compact === "last, first") return { ok: true, value: "Last, First" };
    if (compact === "first last") return { ok: true, value: "First Last" };
    return { ok: false };
  }
  if (kind === "seconds") {
    if (!/^\d+(\.\d+)?$/.test(text)) return { ok: false };
    var seconds = Number(text);
    if (seconds < 10 || seconds > 330) return { ok: false };
    return { ok: true, value: seconds };
  }
  return { ok: false };
}

/**
 * Turns the Settings tab's rows (text, header first) into one config object.
 * A missing row or a value that isn't allowed falls back to the default and
 * adds a Check problem to config.warnings, which the finish message and the
 * Problems tab both show.
 */
function readConfig_(rows) {
  var typed = {};
  for (var r = 1; r < (rows || []).length; r++) {
    var key = cleanText_(rows[r][0]);
    if (key && !typed.hasOwnProperty(key)) typed[key] = rows[r].length > 1 ? rows[r][1] : "";
  }
  var defaults = settingsDefaults_();
  var cfg = { warnings: [] };
  for (var i = 0; i < defaults.length; i++) {
    var d = defaults[i];
    var fallback = readSettingValue_(d.kind, d.value).value;
    var cleanKey = cleanText_(d.key);
    if (!typed.hasOwnProperty(cleanKey)) {
      cfg[d.field] = fallback;
      cfg.warnings.push(makeProblem_("Check", "Settings: " + d.key,
        "Settings has no row for " + d.key + ", so the default (" + (d.value || "blank") + ") was used.",
        "Add a row with " + d.key + " in the Key column, or delete the Settings tab to have it made again with every default."));
      continue;
    }
    var read = readSettingValue_(d.kind, typed[cleanKey]);
    if (read.ok) {
      cfg[d.field] = read.value;
    } else {
      cfg[d.field] = fallback;
      cfg.warnings.push(makeProblem_("Check", "Settings: " + d.key,
        "\"" + String(typed[cleanKey]) + "\" isn't a value " + d.key + " can take, so the default (" + d.value + ") was used.",
        "Change it in Settings. " + d.note));
    }
  }
  if (cfg.aiHighlights) {
    cfg.warnings.push(makeProblem_("Check", "Settings: AI highlights",
      "AI highlights is On, but it does nothing in this version.",
      "Leave it Off. Version 2 needs the school's own Cloud account and sign-off first."));
  }
  cfg.columns = {
    studentId: cfg.studentIdColumn,
    email: cfg.emailColumn,
    firstName: cfg.firstNameColumn,
    lastName: cfg.lastNameColumn,
    name: cfg.nameColumn,
    preferredName: cfg.preferredNameColumn,
    gradYear: cfg.gradYearColumn,
    counselor: cfg.counselorColumn
  };
  return cfg;
}

/**
 * The config you get from a Settings tab holding only the defaults. Tests and
 * the practice generator use it.
 */
function defaultConfig_() {
  return readConfig_(settingsRows_());
}

/**
 * One problem for the Problems tab: Severity (Stop, Skipped or Check),
 * Where (the student, PDF or setting), the problem and what to do about it.
 */
function makeProblem_(severity, where, problem, todo) {
  return { severity: severity, where: where || "", problem: problem || "", todo: todo || "" };
}

/**
 * Makes an error that stops the run with a plain-English message. Code.gs
 * catches it, shows the message and lists it in Problems as a Stop.
 */
function stopError_(where, problem, todo) {
  var err = new Error(problem);
  err.isStop = true;
  err.where = where || "";
  err.problem = problem;
  err.todo = todo || "";
  return err;
}

/**
 * How a problem is stored in one line of a cell (the Problems column of
 * Profiles built and the Status column of PDFs read), so it can be listed
 * again on later runs: "Severity: Problem What to do: ...".
 */
function formatStoredProblem_(p) {
  return p.severity + ": " + p.problem + (p.todo ? " What to do: " + p.todo : "");
}

/**
 * Reads back the problems stored by formatStoredProblem_, one per line.
 * Lines that don't start with a severity are not problems and are ignored.
 */
function parseStoredProblems_(cell, where) {
  var lines = String(cell || "").split(/\r?\n/);
  var out = [];
  for (var i = 0; i < lines.length; i++) {
    var m = /^(Stop|Skipped|Check): ([\s\S]*)$/.exec(lines[i]);
    if (!m) continue;
    var rest = m[2];
    var cut = rest.lastIndexOf(" What to do: ");
    if (cut >= 0) {
      out.push(makeProblem_(m[1], where, rest.slice(0, cut), rest.slice(cut + " What to do: ".length)));
    } else {
      out.push(makeProblem_(m[1], where, rest, ""));
    }
  }
  return out;
}

/**
 * Sorts problems Stop first, then Skipped, then Check, keeping their order
 * otherwise, and drops exact repeats.
 */
function sortProblems_(problems) {
  var seen = {};
  var unique = [];
  for (var i = 0; i < problems.length; i++) {
    var p = problems[i];
    var id = p.severity + "\u0001" + p.where + "\u0001" + p.problem + "\u0001" + p.todo;
    if (seen[id]) continue;
    seen[id] = true;
    unique.push({ p: p, n: unique.length });
  }
  unique.sort(function (a, b) {
    var sa = SEVERITY_ORDER.indexOf(a.p.severity);
    var sb = SEVERITY_ORDER.indexOf(b.p.severity);
    if (sa !== sb) return sa - sb;
    return a.n - b.n;
  });
  var out = [];
  for (var j = 0; j < unique.length; j++) out.push(unique[j].p);
  return out;
}
