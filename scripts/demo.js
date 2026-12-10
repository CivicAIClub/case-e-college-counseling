// npm run demo
//
// Runs the whole tool against the in-memory fakes of Sheets, Drive and Docs,
// on practice data only, the way a club member would demo it in Google:
//   1. Make practice data (demo)
//   2. Check my data
//   3. Build profiles
//   4. Build profiles again (everything unchanged, no PDF read again)
//   5. Change one answer in the Questionnaire tab and write a note under
//      My notes in one Doc, then Build profiles (1 updated, the note kept)
// It prints each finish message and the Problems tab, and writes every
// profile Doc as plain text into demo-output/ (gitignored), so you can read
// them the way a counselor would.
//
// It loads paste-into-apps-script/ProfileBuilder.gs, the file people paste
// into Apps Script, so run `npm run bundle` first if you changed apps-script/.
const fs = require("node:fs");
const path = require("node:path");
const { loadGs } = require("../test/helpers/load");
const { createFakes } = require("../test/helpers/fakes");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "demo-output");

const f = createFakes();
const g = loadGs({ globals: f.globals, bundle: true });
g.nowMs_ = () => f.clock.now;

function show(step, message) {
  console.log("\n== " + step + " ==");
  console.log(message);
}

function showProblems() {
  const rows = f.tab("Problems") || [];
  console.log("\nProblems tab (" + Math.max(0, rows.length - 1) + " rows):");
  for (const r of rows) console.log("  " + r.slice(0, 4).join(" | "));
}

function profileDocs() {
  const rows = f.tab("Profiles built") || [];
  const out = [];
  for (const r of rows.slice(1)) {
    const id = f.idFromUrl(r[2]);
    if (id && f.items.has(id) && !f.items.get(id).trashed) out.push({ name: r[1], id, item: f.items.get(id) });
  }
  return out;
}

// 1 to 3.
show("1. Make practice data (demo)", g.makePracticeData());
show("2. Check my data", g.checkMyData());
showProblems();
f.clock.advance(2 * 60 * 1000);
show("3. Build profiles", g.buildProfiles());
showProblems();

// 4. The same data again.
f.clock.advance(60 * 60 * 1000);
const convertsBefore = f.stats.converts;
show("4. Build profiles again (nothing changed)", g.buildProfiles());
console.log("PDFs turned into text in this run: " + (f.stats.converts - convertsBefore));

// 5. One answer changes and the counselor writes a note in one Doc.
f.clock.advance(24 * 60 * 60 * 1000);
const questionnaire = f.tab("Questionnaire");
const row = questionnaire.findIndex((r) => r[1] === "Ada");
const column = questionnaire[0].findIndex((h) => /^15\. /.test(h));
f.setCell("Questionnaire", row + 1, column + 1, "Volunteering at the aquarium in Mystic, then a week of sailing with my cousins.");
const ada = profileDocs().find((d) => d.name === "Ada Applewood");
const NOTE = "Met with Ada on 11/3 (made-up note): wants to study marine biology; ask Ms. Tamarind for a letter.";
f.typeAtEnd(ada.id, NOTE);
show("5. Build profiles after one answer changed and a note was written in Ada's Doc", g.buildProfiles());
const kept = f.paragraphs(ada.id).some((p) => p.text === NOTE);
console.log("The note under My notes in Ada's Doc is " + (kept ? "still there." : "GONE (this is a bug)."));
showProblems();

// Check that every end-of-term comment the generator wrote is in its
// student's profile, word for word, and that no midterm comment is.
const data = JSON.parse(JSON.stringify(g.practiceData_(12)));
let exact = 0;
const wrong = [];
for (const pdf of data.pdfs) {
  const student = data.roster[pdf.studentIndex];
  if (!student || !pdf.comments.length) continue;
  const doc = profileDocs().find((d) => d.item.name === student.last + ", " + student.first + ": Profile");
  if (!doc) continue;
  const paragraphs = new Set(f.paragraphs(doc.id).map((p) => p.text));
  for (const c of pdf.comments) {
    for (const para of c.comment.split("\n\n")) {
      const shown = paragraphs.has(para);
      if (pdf.kind === "midterm" ? shown : !shown) wrong.push(pdf.name + ": " + para.slice(0, 60));
      else if (!shown) continue;
      else exact++;
    }
  }
}
console.log("\n" + exact + " end-of-term comment paragraphs checked: " +
  (wrong.length ? wrong.length + " WRONG (a bug):\n  " + wrong.join("\n  ") : "every one is in its profile word for word, and no midterm comment is."));

// Write every profile as plain text.
fs.mkdirSync(OUT, { recursive: true });
for (const file of fs.readdirSync(OUT)) if (file.endsWith(".txt")) fs.unlinkSync(path.join(OUT, file));
const docs = profileDocs();
for (const d of docs) {
  const fileName = d.item.name.replace(/[:/\\?*"<>|]/g, " -").replace(/\s+/g, " ") + ".txt";
  const header = "Practice data only: every name, answer and comment here is made up.\n" +
    "Plain-text copy of the Doc \"" + d.item.name + "\". # marks a heading, **bold** a question, <link> a link.\n\n";
  fs.writeFileSync(path.join(OUT, fileName), header + f.docText(d.id));
}
console.log("\nWrote " + docs.length + " profiles to " + path.relative(ROOT, OUT) + "/:");
for (const d of docs) console.log("  " + d.item.name);
if (!kept || wrong.length) process.exitCode = 1;
