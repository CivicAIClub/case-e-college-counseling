// The safety test. It reads every Apps Script file and fails, naming the file
// and line and saying in plain English why it matters, if the code could
// reach the network, send email, share, delete, rename or move a file, write
// to a tab it shouldn't, or use something Apps Script doesn't have. It also
// checks the manifest's permissions and scans every tracked file for the
// school's email domain and for Google Docs or Drive links.
//
// Never weaken this test to make something pass. If a safety rule blocks a
// change, leave that change out and write it down in docs/decisions.md.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { GS_ORDER, GS_DIR, BUNDLE_PATH, MANIFEST_PATH } = require("../scripts/bundle");

const ROOT = path.join(__dirname, "..");

// ------------------------------------------------------------ the scanner

// Returns two copies of a source file, the same length, with line breaks
// kept so line numbers stay right:
//   code: comments blanked out (strings and regular expressions kept);
//   bare: comments, strings and regular expressions all blanked out (their
//         quotes and slashes kept), for brace counting and syntax checks.
function scan(src) {
  const code = src.split("");
  const bare = src.split("");
  const blank = (arr, from, to) => {
    for (let k = from; k < to; k++) if (arr[k] !== "\n") arr[k] = " ";
  };
  let i = 0;
  let last = ""; // the last significant character outside comments, strings and regexes
  let lastWord = "";
  const regexAfter = new Set(["", "(", ",", "=", ":", "[", "!", "&", "|", "?", "{", "}", ";", "+", "-", "*", "%", "<", ">", "~", "^"]);
  const regexAfterWords = new Set(["return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else"]);
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (c === "/" && n === "/") {
      let j = i;
      while (j < src.length && src[j] !== "\n") j++;
      blank(code, i, j);
      blank(bare, i, j);
      i = j;
      continue;
    }
    if (c === "/" && n === "*") {
      const end = src.indexOf("*/", i + 2);
      const j = end < 0 ? src.length : end + 2;
      blank(code, i, j);
      blank(bare, i, j);
      i = j;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) {
        if (src[j] === "\\") j++;
        else if (src[j] === "\n" && c !== "`") break;
        j++;
      }
      blank(bare, i + 1, j);
      i = j + 1;
      last = "a";
      lastWord = "";
      continue;
    }
    if (c === "/" && (regexAfter.has(last) || regexAfterWords.has(lastWord))) {
      let j = i + 1;
      let inClass = false;
      while (j < src.length && src[j] !== "\n") {
        if (src[j] === "\\") { j += 2; continue; }
        if (src[j] === "[") inClass = true;
        else if (src[j] === "]") inClass = false;
        else if (src[j] === "/" && !inClass) break;
        j++;
      }
      blank(bare, i + 1, j);
      j++;
      while (j < src.length && /[a-z]/.test(src[j])) j++;
      i = j;
      last = "a";
      lastWord = "";
      continue;
    }
    if (/[A-Za-z0-9_$]/.test(c)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_$]/.test(src[j])) j++;
      lastWord = src.slice(i, j);
      last = "a";
      i = j;
      continue;
    }
    if (!/\s/.test(c)) {
      last = c;
      lastWord = "";
    }
    i++;
  }
  return { code: code.join(""), bare: bare.join("") };
}

function lineOf(text, index) {
  let line = 1;
  for (let k = 0; k < index; k++) if (text[k] === "\n") line++;
  return line;
}

// The top-level functions of a file: name, start and end (from the bare copy).
function functionRanges(bare) {
  const ranges = [];
  const re = /\bfunction\s+([A-Za-z0-9_$]+)\s*\(/g;
  let depth = 0;
  let pos = 0;
  let m;
  while ((m = re.exec(bare)) !== null) {
    for (; pos < m.index; pos++) {
      if (bare[pos] === "{") depth++;
      else if (bare[pos] === "}") depth--;
    }
    if (depth !== 0) continue;
    let k = bare.indexOf("{", m.index);
    let d = 0;
    for (; k < bare.length; k++) {
      if (bare[k] === "{") d++;
      else if (bare[k] === "}" && --d === 0) break;
    }
    ranges.push({ name: m[1], start: m.index, end: k });
    re.lastIndex = k;
    for (; pos < k + 1; pos++) {
      if (bare[pos] === "{") depth++;
      else if (bare[pos] === "}") depth--;
    }
  }
  return ranges;
}

function enclosingFunction(ranges, index) {
  const r = ranges.find((x) => index >= x.start && index <= x.end);
  return r ? r.name : null;
}

// Statements at the top level that aren't a function declaration or a var.
function topLevelProblems(bare) {
  const found = [];
  let depth = 0;
  let expectStart = true;
  for (let i = 0; i < bare.length; i++) {
    const c = bare[i];
    if (/\s/.test(c)) continue;
    if (depth === 0 && expectStart) {
      if (c === ";") continue;
      if (!/^(function|var)\s/.test(bare.slice(i, i + 9))) found.push(i);
      expectStart = false;
    }
    if (c === "{" || c === "[" || c === "(") depth++;
    else if (c === "}" || c === "]" || c === ")") {
      depth--;
      if (depth === 0 && c === "}") expectStart = true;
    } else if (c === ";" && depth === 0) expectStart = true;
  }
  return found;
}

// ---------------------------------------------------------------- the rules

const NETWORK = "The tool must never send student data anywhere.";
const SHARE = "The tool must never share a file; counseling records stay private.";
const DELETE = "The tool must never delete, trash, copy, rename or change the counselor's files.";
const MAIL = "No email and no triggers: the tool runs only when someone clicks the menu, and never sends anything.";
const OTHER_SERVICE = "The tool only uses Sheets, Docs and Drive; another service could store or send student data somewhere new.";
const EVAL = "Running text as code could run something nobody has reviewed.";
const NODE = "Apps Script doesn't have this, so it would pass in Node and break in Google.";
const OLD_JS = "Apps Script might not run this newer JavaScript; keep to plain, older-style code.";

// Banned in every .gs file and in the bundle. Checked with comments removed
// but strings kept (a link in a string is still a link).
const BANNED_EVERYWHERE = [
  [/\bUrlFetchApp\b/, "UrlFetchApp", NETWORK],
  [/\bfetch\s*\(/, "fetch(", NETWORK],
  [/\bVertexAI\b/, "VertexAI", NETWORK],
  [/http:\/\//, "http://", NETWORK],
  [/https:\/\//, "https://", NETWORK],
  [/\bGmailApp\b/, "GmailApp", MAIL],
  [/\bMailApp\b/, "MailApp", MAIL],
  [/\bScriptApp\b/, "ScriptApp", MAIL],
  [/\bFormApp\b/, "FormApp", OTHER_SERVICE],
  [/\bCalendarApp\b/, "CalendarApp", OTHER_SERVICE],
  [/\bPropertiesService\b/, "PropertiesService", OTHER_SERVICE],
  [/\beval\s*\(/, "eval(", EVAL],
  [/\bnew\s+Function\b/, "new Function", EVAL],
  [/\baddEditors?\b/, "addEditor(s)", SHARE],
  [/\baddViewers?\b/, "addViewer(s)", SHARE],
  [/\baddCommenters?\b/, "addCommenter(s)", SHARE],
  [/\bsetSharing\b/, "setSharing", SHARE],
  [/\bsetOwner\b/, "setOwner", SHARE],
  [/\bDrive\.Permissions\b/, "Drive.Permissions", SHARE],
  [/\bsetTrashed\b/, "setTrashed", DELETE],
  [/\bremoveFile\b/, "removeFile", DELETE],
  [/\bremoveFolder\b/, "removeFolder", DELETE],
  [/\bmakeCopy\b/, "makeCopy", DELETE],
  [/\bDrive\.Files\.remove\b/, "Drive.Files.remove", DELETE],
  [/\bDrive\.Files\.update\b/, "Drive.Files.update", DELETE],
  [/\bDrive\.Files\.delete\b/, "Drive.Files.delete", DELETE],
  [/\brequire\s*\(/, "require(", NODE],
  [/\bprocess\.[A-Za-z_$]/, "process.", NODE],
  [/\bBuffer\.[A-Za-z_$]/, "Buffer.", NODE],
  [/\bsetTimeout\s*\(/, "setTimeout(", NODE],
  [/\bsetInterval\s*\(/, "setInterval(", NODE],
  [/\bnew\s+TextEncoder\b/, "new TextEncoder", NODE],
  [/\bnew\s+TextDecoder\b/, "new TextDecoder", NODE],
  [/\bnew\s+URL\s*\(/, "new URL(", NODE],
  [/\batob\s*\(/, "atob(", NODE],
  [/\bbtoa\s*\(/, "btoa(", NODE],
  [/\bperformance\.[A-Za-z_$]/, "performance.", NODE],
];

// Newer or risky syntax, checked with strings and comments blanked out.
const BANNED_SYNTAX = [
  [/\?\.(?!\d)/, "?. (optional chaining)", OLD_JS],
  [/\?\?/, "?? (nullish coalescing)", OLD_JS],
  [/\bclass\s+[A-Za-z_$]/, "class", OLD_JS],
  [/\bObject\.groupBy\b/, "Object.groupBy", OLD_JS],
  [/\.toSorted\s*\(/, ".toSorted(", OLD_JS],
  [/\.findLast\s*\(/, ".findLast(", OLD_JS],
  [/\.at\s*\(/, ".at(", OLD_JS],
  [/\.replaceAll\s*\(/, ".replaceAll(", OLD_JS],
  [/\bstructuredClone\b/, "structuredClone", OLD_JS],
  [/\binstanceof\s+Date\b/, "instanceof Date", "instanceof Date fails across the Node test context; use Object.prototype.toString.call(value) === \"[object Date]\"."],
  [/\bMath\.random\b/, "Math.random", "The same input must give the same Docs every time; the practice data uses its seeded generator."],
];

// Google services: only Code.gs and PracticeData.gs may use them.
const GOOGLE_SERVICES = [/\bSpreadsheetApp\b/, /\bDriveApp\b/, /\bDocumentApp\b/, /\bDrive\.Files\b/, /\bUtilities\./, /\bSession\./];
const GOOGLE_FILES = ["Code.gs", "PracticeData.gs"];
const GOOGLE_REASON = "Only Code.gs and PracticeData.gs talk to Google, so every other file stays plain logic the tests can check directly.";

// Calls allowed only inside named functions (file and function).
const ONLY_IN = [
  {
    re: /\.(setValue|setValues|appendRow|clear|clearContents|deleteRow|deleteRows|insertSheet|deleteSheet)\s*\(/,
    what: "a sheet write",
    allowed: [["Code.gs", "writeTab_"], ["Code.gs", "upsertRows_"], ["Code.gs", "createTabOnce_"], ["Code.gs", "appendRunLog_"], ["PracticeData.gs", "writePracticeSheet_"]],
    why: "Only the write helpers may write to the Sheet, so the tool can never overwrite the questionnaire or Settings by mistake.",
  },
  {
    re: /\.moveTo\s*\(/,
    what: ".moveTo(",
    allowed: [["Code.gs", "placeNewDoc_"], ["PracticeData.gs", "makePracticeDriveFiles_"]],
    why: "The tool must never move the counselor's files; it only places Docs it has just made.",
  },
  {
    re: /\.removeChild\s*\(/,
    what: ".removeChild(",
    allowed: [["Code.gs", "rewriteAboveMyNotes_"], ["Code.gs", "newProfileDoc_"]],
    why: "The only content the tool may ever remove is the part of its own profile Doc above My notes.",
  },
  {
    re: /\.createFolder\s*\(/,
    what: ".createFolder(",
    allowed: [["Code.gs", "makeStudentFolder_"], ["Code.gs", "makeTextCopiesFolder_"], ["PracticeData.gs", "makePracticeDriveFiles_"]],
    why: "Folders are made only for missing students, for the PDF text copies and for practice data.",
  },
  {
    re: /\.setName\s*\(/,
    what: ".setName(",
    allowed: [["PracticeData.gs", "practicePdfBlob_"]],
    why: "The tool must never rename a file; the one exception names a new practice PDF before it's saved.",
  },
  {
    re: /\bnew\s+Date\s*\(\s*\)|\bDate\.now\s*\(/,
    what: "reading the clock",
    allowed: [["Code.gs", "nowMs_"]],
    why: "Code.gs reads the time only through nowMs_(), so the tests can control it and nothing else depends on the clock.",
  },
];

function checkBanned(file, text, rules, found) {
  for (const [re, what, why] of rules) {
    const g = new RegExp(re.source, "g");
    let m;
    while ((m = g.exec(text)) !== null) found.push(file + ":" + lineOf(text, m.index) + ": " + what + ". " + why);
  }
}

// Every problem in one .gs file's source, as "file:line: what. why" lines.
function checkGsFile(file, src) {
  const { code, bare } = scan(src);
  const found = [];
  checkBanned(file, code, BANNED_EVERYWHERE, found);
  checkBanned(file, bare, BANNED_SYNTAX, found);
  if (!GOOGLE_FILES.includes(file)) {
    for (const re of GOOGLE_SERVICES) {
      const g = new RegExp(re.source, "g");
      let m;
      while ((m = g.exec(bare)) !== null) found.push(file + ":" + lineOf(bare, m.index) + ": " + m[0] + " outside Code.gs and PracticeData.gs. " + GOOGLE_REASON);
    }
  }
  const ranges = functionRanges(bare);
  for (const rule of ONLY_IN) {
    const g = new RegExp(rule.re.source, "g");
    let m;
    while ((m = g.exec(bare)) !== null) {
      const fn = enclosingFunction(ranges, m.index);
      const ok = rule.allowed.some(([f, name]) => f === file && name === fn);
      if (!ok) found.push(file + ":" + lineOf(bare, m.index) + ": " + rule.what + " in " + (fn || "the top level") + ". " + rule.why);
    }
  }
  for (const at of topLevelProblems(bare)) {
    found.push(file + ":" + lineOf(bare, at) + ": only function declarations and var may sit at the top level. All .gs files share one global scope, and Apps Script and the Node tests must both see everything.");
  }
  return found;
}

function readGs(name) {
  return fs.readFileSync(path.join(GS_DIR, name), "utf8");
}

// ----------------------------------------------------------------- the tests

test.describe("the safety test's scanner", () => {
  test("catches each kind of problem in a made-up file", () => {
    const bad = [
      "var A = 1;",
      "const B = 2;",
      "function a() { UrlFetchApp.fetch(\"x\"); }",
      "function b() { var u = \"https://example.org\"; }",
      "function c(f) { f.addEditor(\"x\"); f.setTrashed(true); f.setName(\"y\"); f.moveTo(z); }",
      "function d(s) { s.getRange(1, 1).setValues([[1]]); s.clear(); }",
      "function e(b) { b.removeChild(b.getChild(0)); }",
      "function f(x) { return x?.y ?? process.env.Z; }",
      "function g() { return new Date().getTime() + Math.random(); }",
      "function h() { return SpreadsheetApp.getActive(); }",
      "function i(list) { return list.at(-1) + require(\"fs\"); }",
    ].join("\n");
    const found = checkGsFile("Example.gs", bad).join("\n");
    for (const what of ["UrlFetchApp", "https://", "addEditor(s)", "setTrashed", ".setName(", ".moveTo(", "a sheet write", ".removeChild(",
      "?. (optional chaining)", "?? (nullish coalescing)", "process.", "reading the clock", "Math.random", "SpreadsheetApp outside", ".at(", "require(", "only function declarations and var"]) {
      assert.ok(found.includes(what), "should catch " + what + "\n" + found);
    }
    assert.match(found, /Example\.gs:2: only function declarations/);
  });

  test("doesn't trip on words in comments, strings or prose", () => {
    const fine = [
      "/** Mentions UrlFetchApp, https://example.org, setTrashed and require(x) in a comment. */",
      "var NOTE = \"I am nervous about the college process. Performance. Fetch the ball.\";",
      "// process.env and eval( in a line comment",
      "function ok(text) {",
      "  var re = /https?:\\/\\/|process\\.env/;",
      "  return text.replace(/\\/d\\/([^\\/?#]+)/, \"\") + \"Mr. Example's class at (3)\";",
      "}",
    ].join("\n");
    assert.deepStrictEqual(checkGsFile("Fine.gs", fine), []);
  });

  test("finds every top-level function and what's inside it", () => {
    const { bare } = scan("function a() { var x = { y: function () { return 1; } }; }\nvar B = [1, 2];\nfunction c_() { if (1) { return \"}\"; } }\n");
    assert.deepStrictEqual(functionRanges(bare).map((r) => r.name), ["a", "c_"]);
  });
});

test.describe("the Apps Script files", () => {
  for (const name of GS_ORDER) {
    test(name + " follows every safety rule", () => {
      const found = checkGsFile(name, readGs(name));
      assert.deepStrictEqual(found, [], "\n" + found.join("\n"));
    });
  }

  test("every function the rules allow still exists where the rules expect it", () => {
    for (const rule of ONLY_IN) {
      for (const [file, fn] of rule.allowed) {
        const names = functionRanges(scan(readGs(file)).bare).map((r) => r.name);
        assert.ok(names.includes(fn), file + " should have " + fn);
      }
    }
  });

  test("function names are unique across files", () => {
    const seen = {};
    for (const name of GS_ORDER) {
      for (const r of functionRanges(scan(readGs(name)).bare)) {
        assert.ok(!seen[r.name], r.name + " is in both " + seen[r.name] + " and " + name + "; all .gs files share one global scope.");
        seen[r.name] = name;
      }
    }
  });

  test("the menu handlers don't end in an underscore", () => {
    const code = readGs("Code.gs");
    const handlers = [...code.matchAll(/\.addItem\("[^"]+", "([^"]+)"\)/g)].map((m) => m[1]);
    assert.deepStrictEqual(handlers, ["checkMyData", "buildProfiles", "makePracticeData"]);
    for (const h of handlers) assert.ok(!h.endsWith("_"));
  });

  test("nothing in apps-script/ is a TODO, FIXME or placeholder", () => {
    for (const name of GS_ORDER) {
      // Markers are written in capitals; "todo" in lower case is the Problems tab's "What to do" field.
      assert.doesNotMatch(readGs(name), /\b(TODO|FIXME|XXX|TBD)\b/, name);
      assert.doesNotMatch(readGs(name), /placeholder/i, name);
    }
  });
});

test.describe("the bundle", () => {
  test("has none of the calls banned everywhere", () => {
    const { code } = scan(fs.readFileSync(BUNDLE_PATH, "utf8"));
    const found = [];
    checkBanned("ProfileBuilder.gs", code, BANNED_EVERYWHERE, found);
    assert.deepStrictEqual(found, [], "\n" + found.join("\n"));
  });
});

test.describe("appsscript.json", () => {
  const SCOPES = [
    "https://www.googleapis.com/auth/spreadsheets.currentonly",
    "https://www.googleapis.com/auth/documents",
    "https://www.googleapis.com/auth/drive",
    "https://www.googleapis.com/auth/script.container.ui",
  ];
  for (const file of [path.join(GS_DIR, "appsscript.json"), MANIFEST_PATH]) {
    const label = path.relative(ROOT, file);
    test(label + " asks only for the four permissions and the Drive service", () => {
      const manifest = JSON.parse(fs.readFileSync(file, "utf8"));
      const scopes = manifest.oauthScopes || [];
      for (const s of scopes) assert.ok(SCOPES.includes(s), "Scope " + s + " isn't allowed. The tool needs only Sheets (this one), Docs, Drive and its menu.");
      assert.deepStrictEqual([...scopes].sort(), [...SCOPES].sort(), "the four scopes, each once");
      const services = (manifest.dependencies && manifest.dependencies.enabledAdvancedServices) || [];
      assert.deepStrictEqual(services.map((s) => [s.serviceId, s.userSymbol, s.version]), [["drive", "Drive", "v3"]],
        "The only advanced service is Drive v3 (to read PDFs); anything else could reach outside Drive.");
      for (const key of ["urlFetchWhitelist", "webapp", "executionApi", "addOns"]) {
        assert.ok(!(key in manifest), key + " would let the script be reached or reach out from the web. " + NETWORK);
      }
      assert.strictEqual(manifest.runtimeVersion, "V8");
      assert.strictEqual(manifest.timeZone, "America/New_York");
    });
  }
});

test.describe("every tracked file", () => {
  test("has no school email address and no Google Docs or Drive link", () => {
    // Built from pieces, so neither this test nor the spec flags itself.
    const patterns = [
      ["@" + "pomfret.org", "a school email address. Use made-up students with emails at @example.org."],
      ["docs." + "google.com", "a Google Docs link. Never commit links to Sheets, Docs or Drive; the tool reads links from Settings at run time."],
      ["drive." + "google.com", "a Google Drive link. Never commit links to Sheets, Docs or Drive; the tool reads links from Settings at run time."],
    ];
    const files = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" }).split("\0").filter(Boolean);
    assert.ok(files.length > 20, "git ls-files should list the repo");
    const found = [];
    for (const f of files) {
      const full = path.join(ROOT, f);
      if (!fs.existsSync(full)) continue;
      const text = fs.readFileSync(full, "utf8").toLowerCase();
      for (const [needle, why] of patterns) {
        const at = text.indexOf(needle);
        if (at >= 0) found.push(f + ":" + lineOf(text, at) + ": " + why);
      }
    }
    assert.deepStrictEqual(found, [], "\n" + found.join("\n"));
  });

  test("includes no PDF, spreadsheet export or archive", () => {
    const files = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" }).split("\0").filter(Boolean);
    const risky = files.filter((f) => /\.(pdf|xlsx|xls|csv|zip|docx)$/i.test(f) || /^(real-data|demo-output)\//.test(f));
    assert.deepStrictEqual(risky, [], "Real downloads must never be committed.");
  });
});
