// End-to-end tests: the menu items run against the in-memory fakes of Sheets,
// Drive and Docs, loading the bundle (paste-into-apps-script/ProfileBuilder.gs),
// so the file people paste is the file that's tested. The first part uses a
// small hand-built world that plants every case on purpose; the second runs
// the whole practice-data flow, including 130 students. All names are invented.
const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const { loadGs, plain } = require("./helpers/load");
const { createFakes, MIME } = require("./helpers/fakes");
const QUESTIONS = require("./helpers/questions");

const BANNER = "PRACTICE REPORT CARD: made-up student. Not from Sundial.";

// A report card's text in the practice layout, the way text recognition gives it back.
function report(last, first, term, courses) {
  const lines = [BANNER, "Student: " + last + ", " + first, "Class of 2028", "Term: " + term];
  for (const [course, teacher, comment] of courses) {
    lines.push("Course: " + course, "Teacher: " + teacher, "Grade: B+", "Comment:", ...comment.split("\n\n"));
  }
  return lines.join("\n");
}

const ADA_FALL = report("Applewood", "Ada", "Fall 2025 End of Term", [
  ["English 10", "Ms. Quarry", "Ada writes with real care. She revised her essay on The Odyssey three times.\n\nIn discussion, Ada listens first and then asks the question everyone else missed."],
  ["Biology", "Ms. Tamarind", "Ada kept the cleanest lab notebook in the section."],
]);
const ADA_WINTER = report("Applewood", "Ada", "Winter 2026 End of Term", [
  ["English 10", "Ms. Quarry", "Ada's research paper on tide pools was the strongest in the class."],
]);
const ADA_MIDTERM = report("Applewood", "Ada", "Winter 2026 Midterm", [
  ["English 10", "Ms. Quarry", "Ada is off to a good start this term."],
]);
const THEO_SPRING = report("Van Linden", "Theo", "Spring 2026 End of Term", [
  ["Algebra II", "Dr. Lantern", "Theo explains his reasoning out loud, which helps the whole table."],
]);
const MAEVE_FALL = report("O'Hollis", "Maeve", "Fall 2025 End of Term", [
  ["Spanish II", "Sr. Ortolan", "Maeve leads the warm-up conversation every morning."],
]);
const STRANGER = report("Marchbank", "Zinnia", "Fall 2025 End of Term", [
  ["Studio Art", "Ms. Corriedale", "Zinnia fills a sketchbook a week."],
]);
const LENA_FALL = report("Fernhollow", "Lena", "Fall 2025 End of Term", [
  ["World History", "Mr. Halyard", "Lena connects every reading to the news."],
]);
const IRIS_FALL = report("Hazelbrook", "Iris", "Fall 2025 End of Term", [
  ["Chemistry", "Ms. Ashgrove", "Iris checks every measurement twice."],
]);
const FELIX_OTHER = ["Progress note (made-up layout)", "Felix Emberfield", "Chemistry with Ms. Ashgrove", "Felix is careful and patient in the lab."].join("\n");

const HEADERS = ["Student ID", "First name", "Last name", "Email", "Grad year", "Counselor", QUESTIONS[0], QUESTIONS[1], QUESTIONS[13], QUESTIONS[20], QUESTIONS[21]];

function row(id, first, last, counselor, answers) {
  const email = (first + "." + last).toLowerCase().replace(/[^a-z.]/g, "") + "@example.org";
  return [id, first, last, email, "2028", counselor].concat(answers);
}

function questionnaire() {
  return [
    HEADERS,
    row("S1001", "Ada", "Applewood", "Mr. Example", ["Ada Marie Applewood (Addie)", "Hartford, Connecticut", "Robotics club, because building things with friends is the best part of my week.", "Unknown", "I grew up near the coast.\n\nI like fixing old radios."]),
    row("S1002", "Theo", "Van Linden", "Ms. Sample", ["Theo Van Linden", "Utrecht", "= Robotics captain", "No", "I moved here in eighth grade."]),
    row("S1003", "Maeve", "O'Hollis", "Mr. Example", ["Maeve Rose O'Hollis", "Boston", "- Debate, mostly", "Yes", "Debate taught me to listen."]),
    row("S1004", "Jonah", "Copperleaf", "Ms. Sample", ["Jonah Copperleaf", "Portland, Maine", "Cross-country.", "Unknown", "I run. I read."]),
    row("S1005", "Felix", "Emberfield", "Mr. Example", ["Felix James Emberfield", "Denver", "Chess club.", "No", "I like puzzles."]),
    row("S1006", "Lena", "Fernhollow", "Ms. Sample", ["Lena Fernhollow", "Albany", "Theater crew.", "Yes", "I build sets."]),
    row("S1007", "Omar", "Glimmerstone", "Mr. Example", ["Omar Glimmerstone", "Providence", "Jazz band.", "Unknown", "I play the trumpet."]),
    row("S1008", "Iris", "Hazelbrook", "Ms. Sample", ["", "", "", "", ""]),
    row("S1009", "Kofi", "Kettleby", "Mr. Example", ["Kofi Kettleby", "Accra", "Soccer.", "No", "I coach my brother's team."]),
    row("S1009", "Wren", "Juniperhill", "Ms. Sample", ["Wren Juniperhill", "Burlington", "Garden club.", "Yes", "I grow tomatoes."]),
  ];
}

// The world: a Sheet with Settings and a questionnaire, a folder of report
// card PDFs and a Class of 2028 folder, with every case planted.
function makeWorld(options = {}) {
  const f = createFakes();
  const ctx = loadGs({ globals: f.globals, bundle: true });
  ctx.nowMs_ = () => f.clock.now;
  const pdfFolder = f.addFolder(f.root.id, "Report cards");
  const classFolder = f.addFolder(f.root.id, "Class of 2028");
  const folders = {
    ada: f.addFolder(classFolder.id, "Applewood, Ada (Addie)"),
    theo: f.addFolder(classFolder.id, "Theo Van Linden"),
    maeve: f.addFolder(classFolder.id, "O'Hollis, Maeve"),
    lena1: f.addFolder(classFolder.id, "Fernhollow, Lena"),
    lena2: f.addFolder(classFolder.id, "Lena Fernhollow"),
  };
  const transcript = f.addDoc(folders.maeve.id, "Previous school transcript (demo)", ["Made-up transcript.", "Nothing real."]);
  const pdfs = {
    adaFall: f.addPdf(pdfFolder.id, "Applewood_Ada_Fall_2025_End_of_Term.pdf", ADA_FALL),
    adaFallAgain: f.addPdf(pdfFolder.id, "Applewood_Ada_Fall_2025_End_of_Term (1).pdf", ADA_FALL),
    adaWinter: f.addPdf(pdfFolder.id, "Applewood_Ada_Winter_2026_End_of_Term.pdf", ADA_WINTER),
    adaMidterm: f.addPdf(pdfFolder.id, "Applewood_Ada_Winter_2026_Midterm.pdf", ADA_MIDTERM),
    unnamed: f.addPdf(pdfFolder.id, "report_card (3).pdf", THEO_SPRING),
    maeve: f.addPdf(pdfFolder.id, "OHollis_Maeve_Fall_2025_End_of_Term.pdf", MAEVE_FALL),
    jonahScan: f.addPdf(pdfFolder.id, "Copperleaf_Jonah_Winter_2026_scan.pdf", ""),
    felixOther: f.addPdf(pdfFolder.id, "Emberfield_Felix_progress_report.pdf", FELIX_OTHER),
    stranger: f.addPdf(pdfFolder.id, "Marchbank_Zinnia_Fall_2025_End_of_Term.pdf", STRANGER),
    lena: f.addPdf(pdfFolder.id, "Fernhollow_Lena_Fall_2025_End_of_Term.pdf", LENA_FALL),
    iris: f.addPdf(pdfFolder.id, "Hazelbrook_Iris_Fall_2025_End_of_Term.pdf", IRIS_FALL),
  };
  f.addFile(pdfFolder.id, "Download notes.txt", MIME.PLAIN_TEXT, "made-up notes");
  f.addFolder(pdfFolder.id, "Old downloads");
  f.setTab("Questionnaire", options.questionnaire || questionnaire());
  ctx.createTabOnce_("Settings", ctx.settingsRows_());
  setSetting(f, "PDF folder", f.linkOf(pdfFolder));
  setSetting(f, "Student folders", f.linkOf(classFolder));
  return { f, ctx, pdfFolder, classFolder, folders, transcript, pdfs };
}

function setSetting(f, key, value) {
  const rows = f.tab("Settings");
  const at = rows.findIndex((r) => r[0] === key);
  assert.ok(at > 0, "no setting " + key);
  f.setCell("Settings", at + 1, 2, value);
}

function setAnswer(w, studentId, header, value) {
  const rows = w.f.tab("Questionnaire");
  const r = rows.findIndex((x) => x[0] === studentId);
  const c = rows[0].indexOf(header);
  w.f.setCell("Questionnaire", r + 1, c + 1, value);
}

function problems(w) {
  return w.f.tab("Problems").slice(1).map((r) => r.slice(0, 4));
}

function problemTexts(w) {
  return problems(w).map((r) => r[0] + ": " + r[2]);
}

function profileRows(w) {
  const rows = w.f.tab("Profiles built");
  return rows.slice(1).map((r) => Object.fromEntries(rows[0].map((h, i) => [h, r[i]])));
}

function profileRow(w, name) {
  return profileRows(w).find((r) => r["Student name"] === name);
}

function docIdOf(w, name) {
  return w.f.idFromUrl(profileRow(w, name)["Doc link"]);
}

function lastAlert(w) {
  return w.f.ui.alerts[w.f.ui.alerts.length - 1].message;
}

const EXPECTED_FIRST_PROBLEMS = [
  "Skipped: Two questionnaire rows share the ID S1009. Skipped both.",
  "Skipped: Copperleaf_Jonah_Winter_2026_scan.pdf: no text could be read from this PDF. It may be a scan; open it and check.",
  "Skipped: Marchbank_Zinnia_Fall_2025_End_of_Term.pdf: the name inside it (Marchbank, Zinnia) doesn't match anyone in the questionnaire. Skipped.",
  "Skipped: Two folders match Lena Fernhollow. Skipped; rename one.",
  "Check: Emberfield_Felix_progress_report.pdf: the layout wasn't recognized, so its text is shown as read in Felix Emberfield's profile.",
  "Check: No report card PDFs for Omar Glimmerstone in the PDF folder yet.",
];

test("onOpen adds the Profile Builder menu", () => {
  const w = makeWorld();
  w.ctx.onOpen();
  assert.deepStrictEqual(plain(w.f.ui.menus), [{
    name: "Profile Builder",
    items: [["Check my data", "checkMyData"], ["Build profiles", "buildProfiles"], ["---", null], ["Make practice data (demo)", "makePracticeData"]],
  }]);
});

test("a blank folder link stops the run with a plain-English message, and Settings is made", () => {
  const f = createFakes();
  const ctx = loadGs({ globals: f.globals, bundle: true });
  f.setTab("Questionnaire", questionnaire());
  const message = ctx.checkMyData();
  assert.match(message, /^Stopped\. The PDF folder link in Settings is blank\./);
  assert.ok(f.tab("Settings").length > 10, "Settings was made");
  assert.strictEqual(problems({ f })[0][0], "Stop");
  assert.strictEqual(f.tab("Run log").length, 2, "header and one row");
  assert.match(f.tab("Run log")[1][9], /^Stopped: /);
});

test("a folder link that doesn't open stops with the spec's message", () => {
  const w = makeWorld();
  setSetting(w.f, "PDF folder", "https://fake.example/drive/folders/notAFolder123");
  const message = w.ctx.buildProfiles();
  assert.strictEqual(message, "Stopped. Couldn't open the PDF folder link in Settings. Check the link, and that your account can open that folder.");
  assert.strictEqual(w.f.stats.mutations, 0);
});

test("a missing questionnaire tab stops with a plain-English message", () => {
  const w = makeWorld();
  setSetting(w.f, "Questionnaire tab", "Junior questionnaire");
  assert.match(w.ctx.buildProfiles(), /^Stopped\. There's no tab named "Junior questionnaire" in this Sheet\./);
});

test("Check my data lists the questionnaire, folder and file-name problems and writes nothing to Drive", () => {
  const w = makeWorld();
  const message = w.ctx.checkMyData();
  assert.strictEqual(w.f.stats.mutations, 0, "nothing written to Drive");
  assert.strictEqual(w.f.stats.converts, 0);
  assert.strictEqual(message,
    "Checked: 8 students on your list, 11 PDFs (9 matched), 4 problems. Read the Problems tab, then run Build profiles. " +
    "Build profiles will make 4 new student folders. Ignored 2 items in the PDF folder that aren't PDFs.");
  assert.deepStrictEqual(problemTexts(w), [
    "Skipped: Two questionnaire rows share the ID S1009. Skipped both.",
    "Skipped: Two folders match Lena Fernhollow. Skipped; rename one.",
    "Check: Marchbank_Zinnia_Fall_2025_End_of_Term.pdf: Build profiles will read the name inside this PDF.",
    "Check: report_card (3).pdf: Build profiles will read the name inside this PDF.",
  ]);
  assert.strictEqual(w.f.tab("PDFs read"), null, "Check my data doesn't write PDFs read");
});

test("Build profiles makes one Doc per student in the right folder and lists every planted problem", () => {
  const w = makeWorld();
  const message = w.ctx.buildProfiles();
  assert.strictEqual(message,
    "Done: 7 created, 0 updated, 0 unchanged, 1 skipped. 11 PDFs read (11 turned into text this run). 6 problems: read the Problems tab. " +
    "New folders made: 4. Ignored 2 items in the PDF folder that aren't PDFs.");
  assert.deepStrictEqual(problemTexts(w), EXPECTED_FIRST_PROBLEMS);

  // Each Doc sits directly in the student's own folder, named "Last, First: Profile".
  const where = (name) => {
    const doc = w.f.items.get(docIdOf(w, name));
    return [doc.name, w.f.items.get(doc.parentId).name];
  };
  assert.deepStrictEqual(where("Ada Applewood"), ["Applewood, Ada: Profile", "Applewood, Ada (Addie)"]);
  assert.deepStrictEqual(where("Theo Van Linden"), ["Van Linden, Theo: Profile", "Theo Van Linden"]);
  assert.deepStrictEqual(where("Maeve O'Hollis"), ["O'Hollis, Maeve: Profile", "O'Hollis, Maeve"]);
  assert.deepStrictEqual(where("Omar Glimmerstone"), ["Glimmerstone, Omar: Profile", "Glimmerstone, Omar"]);
  assert.deepStrictEqual(where("Iris Hazelbrook"), ["Hazelbrook, Iris: Profile", "Hazelbrook, Iris"]);
  const newFolders = w.f.childrenOf(w.classFolder.id).filter((i) => i.kind === "folder").map((i) => i.name).sort();
  assert.deepStrictEqual(newFolders, ["Applewood, Ada (Addie)", "Copperleaf, Jonah", "Emberfield, Felix", "Fernhollow, Lena", "Glimmerstone, Omar", "Hazelbrook, Iris", "Lena Fernhollow", "O'Hollis, Maeve", "Theo Van Linden"]);

  // The transcript in Maeve's folder is untouched, and Lena's two folders stay empty.
  const transcript = w.f.items.get(w.transcript.id);
  assert.strictEqual(transcript.parentId, w.folders.maeve.id);
  assert.deepStrictEqual(transcript.doc.paragraphs.map((p) => p.text), ["Made-up transcript.", "Nothing real."]);
  assert.deepStrictEqual(w.f.childrenOf(w.folders.lena1.id), []);
  assert.deepStrictEqual(w.f.childrenOf(w.folders.lena2.id), []);

  // PDFs stay where they were; text copies go in the tool's own folder.
  for (const pdf of Object.values(w.pdfs)) assert.strictEqual(w.f.items.get(pdf.id).parentId, w.pdfFolder.id);
  const textFolder = w.f.findByName("PDF text copies (made by the Profile Builder)");
  assert.strictEqual(textFolder.length, 1);
  assert.strictEqual(textFolder[0].parentId, w.pdfFolder.id);
  assert.strictEqual(w.f.childrenOf(textFolder[0].id).length, 11);

  // Profiles built and PDFs read have one row per student and per PDF.
  const statuses = Object.fromEntries(profileRows(w).map((r) => [r["Student name"], r.Status]));
  assert.deepStrictEqual(statuses, {
    "Ada Applewood": "created", "Theo Van Linden": "created", "Maeve O'Hollis": "created", "Jonah Copperleaf": "created",
    "Felix Emberfield": "created", "Lena Fernhollow": "skipped: two folders match", "Omar Glimmerstone": "created", "Iris Hazelbrook": "created",
  });
  const pdfRows = w.f.tab("PDFs read");
  assert.deepStrictEqual(pdfRows[0], ["PDF link", "PDF name", "PDF last updated", "Text copy link", "Student key", "Student name", "Layout", "Comments found", "Status"]);
  const byName = Object.fromEntries(pdfRows.slice(1).map((r) => [r[1], r]));
  assert.strictEqual(byName["report_card (3).pdf"][5], "Theo Van Linden");
  assert.strictEqual(byName["report_card (3).pdf"][8], "OK: matched by the name inside it");
  assert.strictEqual(byName["Applewood_Ada_Fall_2025_End_of_Term.pdf"][8], "OK: matched by name in the file name");
  assert.strictEqual(byName["Applewood_Ada_Fall_2025_End_of_Term.pdf"][6], "recognized");
  assert.strictEqual(byName["Applewood_Ada_Fall_2025_End_of_Term.pdf"][7], "2");
  assert.strictEqual(byName["Applewood_Ada_Fall_2025_End_of_Term.pdf"][2], String(w.pdfs.adaFall.updated));
  assert.strictEqual(byName["Emberfield_Felix_progress_report.pdf"][6], "not recognized");
  assert.strictEqual(byName["Copperleaf_Jonah_Winter_2026_scan.pdf"][6], "empty");
  assert.match(byName["Marchbank_Zinnia_Fall_2025_End_of_Term.pdf"][8], /^Skipped: /);
  assert.strictEqual(byName["Marchbank_Zinnia_Fall_2025_End_of_Term.pdf"][4], "");

  // The Run log has a header and one row.
  const log = w.f.tab("Run log");
  assert.strictEqual(log.length, 2);
  assert.deepStrictEqual(log[1].slice(1), ["Build profiles", 8, 7, 0, 0, 1, 11, 6, "Finished"]);
});

test("a profile Doc holds the answers, the end-of-term comments newest first, the sources and My notes", () => {
  const w = makeWorld();
  w.ctx.buildProfiles();
  const text = w.f.docText(docIdOf(w, "Ada Applewood"));
  const link = (pdf) => w.f.linkOf(w.f.items.get(pdf.id));
  assert.strictEqual(text, [
    "# Ada Applewood",
    "Class of 2028 · Counselor: Mr. Example",
    "Built by the Student Profile Builder on December 10, 2026. Everything above My notes is rebuilt each time you run it; write your own notes under My notes.",
    "",
    "## Questionnaire answers",
    "**1. Full name (first, middle, last, preferred):**",
    "Ada Marie Applewood (Addie)",
    "**2. Place of birth:**",
    "Hartford, Connecticut",
    "**14. Which extracurricular activity is most important to you and why?**",
    "Robotics club, because building things with friends is the best part of my week.",
    "**21. Will your family be applying for financial aid?**",
    "Unknown",
    "**" + QUESTIONS[21] + "**",
    "I grew up near the coast.",
    "I like fixing old radios.",
    "",
    "## Teacher comments (end of term)",
    "",
    "### Winter 2026 End of Term",
    "",
    "#### English 10 · Ms. Quarry",
    "Ada's research paper on tide pools was the strongest in the class.",
    "",
    "### Fall 2025 End of Term",
    "",
    "#### English 10 · Ms. Quarry",
    "Ada writes with real care. She revised her essay on The Odyssey three times.",
    "In discussion, Ada listens first and then asks the question everyone else missed.",
    "",
    "#### Biology · Ms. Tamarind",
    "Ada kept the cleanest lab notebook in the section.",
    "**From:**",
    "Applewood_Ada_Fall_2025_End_of_Term (1).pdf <" + link(w.pdfs.adaFallAgain) + ">",
    "Applewood_Ada_Fall_2025_End_of_Term.pdf <" + link(w.pdfs.adaFall) + ">",
    "Applewood_Ada_Winter_2026_End_of_Term.pdf <" + link(w.pdfs.adaWinter) + ">",
    "Applewood_Ada_Winter_2026_Midterm.pdf <" + link(w.pdfs.adaMidterm) + ">",
    "Midterm comments are left out. To include them, set Include midterm comments to Yes in Settings.",
    "",
    "## Standout comments",
    "Not picked yet.",
    "To have Gemini suggest them, open Gemini in this Doc's side panel and paste:",
    "Using only the teacher comments in this document, copy word for word the six to eight sentences that say the most about this student as a learner and as a person. For each one, give the course, teacher and term. Don't paraphrase, summarize or add anything.",
    "Check every quote against the teacher comments above before you use it.",
    "",
    "## My notes",
    "",
  ].join("\n") + "\n");

  // Every paragraph has its heading, bold and link set explicitly.
  const paragraphs = w.f.paragraphs(docIdOf(w, "Ada Applewood"));
  assert.strictEqual(paragraphs[0].heading, "TITLE");
  assert.strictEqual(paragraphs[1].heading, "NORMAL");
  assert.strictEqual(paragraphs[paragraphs.length - 1].heading, "NORMAL");
  assert.strictEqual(paragraphs.filter((p) => p.link).length, 4);
  assert.ok(paragraphs.filter((p) => p.bold).every((p) => p.heading === "NORMAL"));
});

test("profiles show a blank answer set, an unrecognized layout and an empty PDF as the spec says", () => {
  const w = makeWorld();
  w.ctx.buildProfiles();
  const iris = w.f.docText(docIdOf(w, "Iris Hazelbrook"));
  assert.match(iris, /## Questionnaire answers\nNo answers yet\.\n/);
  const felix = w.f.docText(docIdOf(w, "Felix Emberfield"));
  assert.match(felix, /### Emberfield_Felix_progress_report\.pdf \(shown as read; the layout wasn't recognized\)\nProgress note \(made-up layout\)\nFelix Emberfield\nChemistry with Ms\. Ashgrove\nFelix is careful and patient in the lab\.\n\*\*From:\*\*\n/);
  const jonah = w.f.docText(docIdOf(w, "Jonah Copperleaf"));
  assert.match(jonah, /\nCopperleaf_Jonah_Winter_2026_scan\.pdf: no text could be read from this PDF\. It may be a scan; open it and check\.\n\*\*From:\*\*\n/);
  const omar = w.f.docText(docIdOf(w, "Omar Glimmerstone"));
  assert.match(omar, /## Teacher comments \(end of term\)\nNo report card PDFs for this student in the PDF folder yet\.\n/);
  const theo = w.f.docText(docIdOf(w, "Theo Van Linden"));
  assert.match(theo, /\n= Robotics captain\n/, "an answer starting with = goes into the Doc as is");
  const maeve = w.f.docText(docIdOf(w, "Maeve O'Hollis"));
  assert.match(maeve, /\n- Debate, mostly\n/);
});

test("a second Build profiles reports every student unchanged, converts no PDF and still lists every problem", () => {
  const w = makeWorld();
  w.ctx.buildProfiles();
  const before = problems(w);
  const docs = w.f.stats.docsCreated;
  const converts = w.f.stats.converts;
  w.f.clock.advance(60 * 60 * 1000);
  const message = w.ctx.buildProfiles();
  assert.strictEqual(message,
    "Done: 0 created, 0 updated, 7 unchanged, 1 skipped. 11 PDFs read (0 turned into text this run). 6 problems: read the Problems tab. " +
    "Ignored 2 items in the PDF folder that aren't PDFs.");
  assert.strictEqual(w.f.stats.converts, converts, "no PDF converted");
  assert.strictEqual(w.f.stats.docsCreated, docs);
  assert.deepStrictEqual(problems(w), before);
  assert.strictEqual(profileRow(w, "Ada Applewood").Status, "unchanged");
  assert.strictEqual(w.f.tab("Run log").length, 3);

  // Check my data after a build sees the same problems, now that the PDFs are read.
  const check = w.ctx.checkMyData();
  assert.match(check, /^Checked: 8 students on your list, 11 PDFs \(10 matched\), 6 problems\./);
  assert.deepStrictEqual(problems(w), before);
});

test("after one answer changes and a note is written under My notes, only that student is updated and the note stays", () => {
  const w = makeWorld();
  w.ctx.buildProfiles();
  const adaDoc = docIdOf(w, "Ada Applewood");
  w.f.typeAtEnd(adaDoc, "Met with Ada on 11/3: wants to study ocean engineering.");
  setAnswer(w, "S1001", QUESTIONS[1], "Mystic, Connecticut");
  w.f.clock.advance(24 * 60 * 60 * 1000);
  const message = w.ctx.buildProfiles();
  assert.match(message, /^Done: 0 created, 1 updated, 6 unchanged, 1 skipped\. 11 PDFs read \(0 turned into text this run\)\./);
  assert.strictEqual(docIdOf(w, "Ada Applewood"), adaDoc, "same Doc");
  const text = w.f.docText(adaDoc);
  assert.match(text, /\*\*2\. Place of birth:\*\*\nMystic, Connecticut\n/);
  assert.doesNotMatch(text, /Hartford/);
  assert.match(text, /Built by the Student Profile Builder on December 11, 2026\./);
  assert.ok(text.endsWith("## My notes\n\nMet with Ada on 11/3: wants to study ocean engineering.\n"), text.slice(-200));
  assert.strictEqual((text.match(/## Questionnaire answers/g) || []).length, 1, "nothing duplicated");
  assert.strictEqual((text.match(/## My notes/g) || []).length, 1);
  assert.strictEqual(profileRow(w, "Ada Applewood").Status, "updated");

  // The rebuilt Doc is formatted exactly like a brand-new one (inserted
  // paragraphs don't pick up their neighbour's formatting).
  const rebuilt = w.f.paragraphs(adaDoc);
  w.f.trash(adaDoc);
  w.ctx.buildProfiles();
  const fresh = w.f.paragraphs(docIdOf(w, "Ada Applewood"));
  assert.deepStrictEqual(rebuilt.slice(0, fresh.length - 1), fresh.slice(0, fresh.length - 1));
});

test("a Doc whose My notes heading is gone is left alone and listed", () => {
  const w = makeWorld();
  w.ctx.buildProfiles();
  const theoDoc = docIdOf(w, "Theo Van Linden");
  const item = w.f.items.get(theoDoc);
  item.doc.paragraphs.find((p) => p.text === "My notes").heading = "NORMAL";
  const before = JSON.stringify(item.doc.paragraphs);
  setAnswer(w, "S1002", QUESTIONS[1], "Leiden");
  w.ctx.buildProfiles();
  assert.strictEqual(JSON.stringify(item.doc.paragraphs), before, "Doc unchanged");
  assert.ok(problems(w).some((r) => r.join(" | ") === "Skipped | Theo Van Linden | Theo Van Linden: the profile has no My notes heading, so it wasn't updated. | Add a Heading 1 called My notes, or delete the Doc to have it rebuilt."));
  assert.strictEqual(profileRow(w, "Theo Van Linden").Status, "skipped: its Doc can't be updated safely");
  assert.strictEqual(profileRow(w, "Theo Van Linden")["Doc link"], w.f.linkOf(item));
});

test("a Doc with the profile's name: taken over when it has the marker, left alone when it doesn't", () => {
  const w = makeWorld();
  w.f.addDoc(w.folders.maeve.id, "O'Hollis, Maeve: Profile", ["My own draft about Maeve.", "My notes"]);
  w.ctx.buildProfiles();
  assert.ok(problemTexts(w).includes("Skipped: A Doc named \"O'Hollis, Maeve: Profile\" is already in the folder and wasn't made by the tool. Not changed."));
  const draft = w.f.findByName("O'Hollis, Maeve: Profile");
  assert.strictEqual(draft.length, 1, "no second Doc made");
  assert.deepStrictEqual(draft[0].doc.paragraphs.map((p) => p.text), ["My own draft about Maeve.", "My notes"]);

  // Ada's row disappears (a new copy of the Sheet, say): her Doc has the marker, so it's taken over.
  const adaDoc = docIdOf(w, "Ada Applewood");
  w.f.typeAtEnd(adaDoc, "A note to keep.");
  const rows = w.f.tab("Profiles built").filter((r) => r[1] !== "Ada Applewood");
  w.f.setTab("Profiles built", rows);
  const docs = w.f.stats.docsCreated;
  w.ctx.buildProfiles();
  assert.strictEqual(w.f.stats.docsCreated, docs, "no new Doc");
  assert.strictEqual(docIdOf(w, "Ada Applewood"), adaDoc);
  assert.strictEqual(profileRow(w, "Ada Applewood").Status, "updated");
  assert.ok(w.f.docText(adaDoc).endsWith("## My notes\n\nA note to keep.\n"));
});

test("a trashed profile Doc is made again, with a note", () => {
  const w = makeWorld();
  w.ctx.buildProfiles();
  const old = docIdOf(w, "Iris Hazelbrook");
  w.f.trash(old);
  const message = w.ctx.buildProfiles();
  assert.match(message, /^Done: 1 created, 0 updated, 6 unchanged, 1 skipped\./);
  assert.notStrictEqual(docIdOf(w, "Iris Hazelbrook"), old);
  assert.ok(problemTexts(w).includes("Check: Iris Hazelbrook: the profile Doc recorded in Profiles built couldn't be opened or is in the trash, so a new one was made."));
  // The note is for this run only.
  w.ctx.buildProfiles();
  assert.ok(!problemTexts(w).some((p) => p.includes("couldn't be opened or is in the trash")));
});

test("with the clock forced past Stop after, a run stops early and the next run finishes the rest", () => {
  const w = makeWorld();
  let calls = 0;
  const start = w.f.clock.now;
  // 1 call at the start, 1 after each of the 11 PDFs, then 1 after each student:
  // the clock jumps on the third student.
  w.ctx.nowMs_ = () => (++calls <= 14 ? start : start + 300 * 1000);
  const message = w.ctx.buildProfiles();
  assert.strictEqual(message, "Stopped early to stay under Google's 6-minute limit: built 3 of 8. Run Build profiles again to carry on. Ignored 2 items in the PDF folder that aren't PDFs.");
  assert.strictEqual(profileRows(w).length, 3);
  assert.strictEqual(w.f.tab("Run log")[1][9], "Stopped early");
  const converts = w.f.stats.converts;

  w.ctx.nowMs_ = () => w.f.clock.now;
  const next = w.ctx.buildProfiles();
  assert.match(next, /^Done: 4 created, 0 updated, 3 unchanged, 1 skipped\. 11 PDFs read \(0 turned into text this run\)\./);
  assert.strictEqual(w.f.stats.converts, converts);
  assert.deepStrictEqual(problemTexts(w), EXPECTED_FIRST_PROBLEMS);
});

test("stopping early in the middle of the PDFs keeps what was read, and the next run carries on", () => {
  const w = makeWorld();
  let calls = 0;
  const start = w.f.clock.now;
  w.ctx.nowMs_ = () => (++calls <= 4 ? start : start + 300 * 1000);
  const message = w.ctx.buildProfiles();
  assert.match(message, /^Stopped early to stay under Google's 6-minute limit: built 0 of 8\./);
  assert.strictEqual(w.f.tab("PDFs read").length - 1, 4);
  assert.strictEqual(w.f.stats.converts, 4);
  w.ctx.nowMs_ = () => w.f.clock.now;
  w.ctx.buildProfiles();
  assert.strictEqual(w.f.stats.converts, 11, "the first four aren't converted again");
  assert.deepStrictEqual(problemTexts(w), EXPECTED_FIRST_PROBLEMS);
});

test("a Date, a number and a boolean in questionnaire cells come out as text", () => {
  const w = makeWorld();
  setAnswer(w, "S1001", QUESTIONS[1], vm.runInContext("new Date(2010, 3, 5, 12, 0, 0)", w.ctx));
  setAnswer(w, "S1001", QUESTIONS[13], 42);
  setAnswer(w, "S1001", QUESTIONS[20], true);
  const rows = w.f.tab("Questionnaire");
  rows[1][4] = 2028;
  w.f.setTab("Questionnaire", rows);
  w.ctx.buildProfiles();
  const text = w.f.docText(docIdOf(w, "Ada Applewood"));
  assert.match(text, /\*\*2\. Place of birth:\*\*\n2010-04-05\n/);
  assert.match(text, /most important to you and why\?\*\*\n42\n/);
  assert.match(text, /financial aid\?\*\*\ntrue\n/);
  assert.match(text, /\nClass of 2028 · Counselor: Mr\. Example\n/);
});

test("a PDF downloaded again with the same name is noticed and read again", () => {
  const w = makeWorld();
  w.ctx.buildProfiles();
  const converts = w.f.stats.converts;
  w.f.clock.advance(5 * 60 * 1000);
  w.f.redownload(w.pdfs.adaWinter.id, ADA_WINTER.replace("tide pools", "salt marshes"));
  const message = w.ctx.buildProfiles();
  assert.match(message, /^Done: 0 created, 1 updated, 6 unchanged, 1 skipped\. 11 PDFs read \(1 turned into text this run\)\./);
  assert.strictEqual(w.f.stats.converts, converts + 1);
  assert.match(w.f.docText(docIdOf(w, "Ada Applewood")), /research paper on salt marshes/);
});

test("a deleted text copy is made again, with a note", () => {
  const w = makeWorld();
  w.ctx.buildProfiles();
  const pdfRow = w.f.tab("PDFs read").find((r) => r[1] === "report_card (3).pdf");
  w.f.trash(w.f.idFromUrl(pdfRow[3]));
  setAnswer(w, "S1002", QUESTIONS[1], "Leiden");
  const converts = w.f.stats.converts;
  const message = w.ctx.buildProfiles();
  assert.match(message, /^Done: 0 created, 1 updated, 6 unchanged, 1 skipped\. 11 PDFs read \(1 turned into text this run\)\./);
  assert.strictEqual(w.f.stats.converts, converts + 1);
  assert.ok(problemTexts(w).includes("Check: report_card (3).pdf: its text copy couldn't be opened (it may have been deleted), so a new one was made."));
  assert.match(w.f.docText(docIdOf(w, "Theo Van Linden")), /Theo explains his reasoning out loud/);
});

test("Only build for counselor builds only that counselor's students and doesn't read the others' PDFs", () => {
  const w = makeWorld();
  setSetting(w.f, "Only build for counselor", "  mr. example ");
  const message = w.ctx.buildProfiles();
  assert.match(message, /^Done: 4 created, 0 updated, 0 unchanged, 0 skipped\. 11 PDFs read \(8 turned into text this run\)\./);
  assert.match(message, / Not on your list: 4\./);
  assert.deepStrictEqual(profileRows(w).map((r) => r["Student name"]), ["Ada Applewood", "Maeve O'Hollis", "Felix Emberfield", "Omar Glimmerstone"]);
  const statuses = Object.fromEntries(w.f.tab("PDFs read").slice(1).map((r) => [r[1], r[8]]));
  assert.strictEqual(statuses["Hazelbrook_Iris_Fall_2025_End_of_Term.pdf"], "Not on your list");
  assert.strictEqual(statuses["report_card (3).pdf"], "Not on your list");
  assert.ok(!problemTexts(w).some((p) => /Lena|Jonah|Copperleaf/.test(p)), "other counselors' students raise no problems");
});

test("Only build for counselor without a Counselor column stops", () => {
  const rows = questionnaire().map((r) => r.filter((_, i) => i !== 5));
  const w = makeWorld({ questionnaire: rows });
  setSetting(w.f, "Only build for counselor", "Mr. Example");
  assert.match(w.ctx.buildProfiles(), /^Stopped\. /);
  assert.strictEqual(problems(w)[0][0], "Stop");
});

test("a PDF over 2 MB gets a Check problem", () => {
  const w = makeWorld();
  w.f.items.get(w.pdfs.iris.id).size = 3 * 1024 * 1024;
  w.ctx.buildProfiles();
  assert.ok(problemTexts(w).includes("Check: Hazelbrook_Iris_Fall_2025_End_of_Term.pdf is over 2 MB, so Google may not read all of it."));
  const row = problems(w).find((r) => r[2].includes("over 2 MB"));
  assert.strictEqual(row[3], "Check this student's profile against the PDF.");
});

test("a Setting that can't be read falls back to its default and says so", () => {
  const w = makeWorld();
  setSetting(w.f, "Stop after (seconds)", "soon");
  const message = w.ctx.buildProfiles();
  assert.match(message, /Some Settings couldn't be read, so their defaults were used: see Problems\./);
  assert.ok(problems(w).some((r) => r[0] === "Check" && r[1] === "Settings: Stop after (seconds)"));
});

test("one student's failure doesn't sink the run", () => {
  const w = makeWorld();
  const realCreate = w.f.globals.DocumentApp.create;
  w.f.globals.DocumentApp.create = (name) => {
    if (name.startsWith("Glimmerstone")) throw new Error("Service Documents failed while accessing document");
    return realCreate(name);
  };
  const message = w.ctx.buildProfiles();
  assert.match(message, /^Done: 6 created, 0 updated, 0 unchanged, 2 skipped\./);
  assert.ok(problemTexts(w).includes("Skipped: Omar Glimmerstone: something went wrong building this profile (Service Documents failed while accessing document). Skipped."));
  assert.ok(w.f.console.logged.error.some((e) => e.includes("Omar Glimmerstone")), "the error is logged");
  w.f.globals.DocumentApp.create = realCreate;
  w.ctx.buildProfiles();
  assert.strictEqual(profileRow(w, "Omar Glimmerstone").Status, "created");
});

test("an unexpected error shows a plain-English message, with the details only in the log", () => {
  const w = makeWorld();
  w.f.globals.DriveApp.getRootFolder = () => null;
  const getFolder = w.f.globals.DriveApp.getFolderById;
  w.f.globals.DriveApp.getFolderById = (id) => {
    const folder = getFolder(id);
    folder.getFiles = () => { throw new Error("We're sorry, a server error occurred. Please wait a bit and try again."); };
    return folder;
  };
  const message = w.ctx.buildProfiles();
  assert.strictEqual(message, "Build profiles stopped because something went wrong: We're sorry, a server error occurred. Please wait a bit and try again. Nothing was deleted or shared. Try again; if it keeps happening, tell the club what you clicked, using made-up names.");
  assert.doesNotMatch(message, /\bat \w+.*\(/, "no stack trace");
  assert.ok(w.f.console.logged.error.some((e) => e.includes("Build profiles failed")));
  assert.strictEqual(problems(w)[0][0], "Stop");
});

test("the write helpers refuse every tab but their own", () => {
  const w = makeWorld();
  assert.throws(() => w.ctx.writeTab_("Questionnaire", [["x"]]), /only writes the Problems tab/);
  assert.throws(() => w.ctx.writeTab_("Settings", [["x"]]), /only writes the Problems tab/);
  assert.throws(() => w.ctx.upsertRows_("Settings", "Key", [["x"]]), /only writes the Profiles built and PDFs read tabs/);
  assert.throws(() => w.ctx.upsertRows_("Questionnaire", "Student key", [["x"]]), /only writes/);
  assert.throws(() => w.ctx.createTabOnce_("Questionnaire", [["x"]]), /only makes the Settings tab/);
  assert.deepStrictEqual(w.f.tab("Questionnaire"), questionnaire());
});

test("upsertRows_ updates rows in place, adds new ones, never deletes, and keeps IDs as text", () => {
  const w = makeWorld();
  const row = (key, status) => [key, "Name " + key, "", "", "", "", status, ""];
  w.ctx.upsertRows_("Profiles built", "Student key", [row("00123", "created"), row("S2", "created")]);
  w.ctx.upsertRows_("Profiles built", "Student key", [row("S3", "created"), row("00123", "updated")]);
  const rows = w.f.tab("Profiles built");
  assert.deepStrictEqual(rows.map((r) => [r[0], r[6]]), [["Student key", "Status"], ["00123", "updated"], ["S2", "created"], ["S3", "created"]]);
});

test("writeTab_ rewrites Problems, and text starting with =, +, - or @ is written safely", () => {
  const w = makeWorld();
  w.ctx.writeTab_("Problems", [["Severity", "Where"], ["Check", "=SUM(A1)"], ["Check", "+1"], ["Check", "-x"], ["Check", "@me"]]);
  w.ctx.writeTab_("Problems", [["Severity", "Where"], ["Check", "=HYPERLINK(1)"]]);
  assert.deepStrictEqual(w.f.tab("Problems"), [["Severity", "Where"], ["Check", "=HYPERLINK(1)"]], "stored as text, old rows gone");
  assert.strictEqual(w.ctx.safeCell_("=1+1"), "'=1+1");
  assert.strictEqual(w.ctx.safeCell_("+1"), "'+1");
  assert.strictEqual(w.ctx.safeCell_("-1"), "'-1");
  assert.strictEqual(w.ctx.safeCell_("@x"), "'@x");
  assert.strictEqual(w.ctx.safeCell_("Ada"), "Ada");
  assert.strictEqual(w.ctx.safeCell_(5), "5");
});

test("idFromLink_ takes the ID from a folder link, a file link or a bare ID", () => {
  const { ctx } = makeWorld();
  assert.strictEqual(ctx.idFromLink_("https://fake.example/drive/folders/abcDEF123?usp=sharing"), "abcDEF123");
  assert.strictEqual(ctx.idFromLink_("https://fake.example/drive/u/0/folders/abc_-9/"), "abc_-9");
  assert.strictEqual(ctx.idFromLink_("https://fake.example/document/d/xyZ789/edit"), "xyZ789");
  assert.strictEqual(ctx.idFromLink_("https://fake.example/open?id=Qq12"), "Qq12");
  assert.strictEqual(ctx.idFromLink_("  Folder123abc  "), "Folder123abc");
  assert.strictEqual(ctx.idFromLink_("not a link at all"), "");
  assert.strictEqual(ctx.idFromLink_(""), "");
});

test("sha256Hex_ turns Apps Script's signed bytes into the usual hex", () => {
  const { ctx } = makeWorld();
  const crypto = require("node:crypto");
  for (const text of ["", "Ada Applewood", "é ü ñ · emoji 🙂", JSON.stringify({ a: [1, 2, 3] })]) {
    assert.strictEqual(ctx.sha256Hex_(text), crypto.createHash("sha256").update(text, "utf8").digest("hex"));
  }
});

test("cellText_ turns any cell into text", () => {
  const { ctx } = makeWorld();
  assert.strictEqual(ctx.cellText_(vm.runInContext("new Date(2026, 9, 31, 9, 30)", ctx)), "2026-10-31");
  assert.strictEqual(ctx.cellText_(0), "0");
  assert.strictEqual(ctx.cellText_(false), "false");
  assert.strictEqual(ctx.cellText_(null), "");
  assert.strictEqual(ctx.cellText_(undefined), "");
  assert.strictEqual(ctx.cellText_("  as typed "), "  as typed ");
});

// ------------------------------------------------------- the practice flow

// A new Sheet in which Make practice data has run. With a count, the same
// pieces Make practice data uses are run with that many students.
function practiceWorld(count) {
  const f = createFakes();
  const g = loadGs({ globals: f.globals, bundle: true });
  g.nowMs_ = () => f.clock.now;
  if (!count) {
    g.makePracticeData();
  } else {
    g.createTabOnce_("Settings", g.settingsRows_());
    const data = g.practiceData_(count);
    const made = g.makePracticeDriveFiles_(data);
    g.writePracticeSheet_(g.readSettingsConfig_(), data.questionnaire, made.pdfFolderLink, made.studentFoldersLink);
  }
  return { f, g, ctx: g };
}

const PLANTED_CHECK = [
  "Skipped | Questionnaire rows 12 and 13 | Two questionnaire rows share the ID S1011. Skipped both.",
  "Skipped | Lena Fernhollow | Two folders match Lena Fernhollow. Skipped; rename one.",
  "Check | Marchbank_Zinnia_Fall_2025_End_of_Term.pdf | Marchbank_Zinnia_Fall_2025_End_of_Term.pdf: Build profiles will read the name inside this PDF.",
  "Check | report_card (3).pdf | report_card (3).pdf: Build profiles will read the name inside this PDF.",
];
const PLANTED_BUILD = [
  "Skipped | Questionnaire rows 12 and 13 | Two questionnaire rows share the ID S1011. Skipped both.",
  "Skipped | Copperleaf_Jonah_Winter_2026_scan.pdf | Copperleaf_Jonah_Winter_2026_scan.pdf: no text could be read from this PDF. It may be a scan; open it and check.",
  "Skipped | Marchbank_Zinnia_Fall_2025_End_of_Term.pdf | Marchbank_Zinnia_Fall_2025_End_of_Term.pdf: the name inside it (Marchbank, Zinnia) doesn't match anyone in the questionnaire. Skipped.",
  "Skipped | Lena Fernhollow | Two folders match Lena Fernhollow. Skipped; rename one.",
  "Check | Emberfield_Felix_progress_report.pdf | Emberfield_Felix_progress_report.pdf: the layout wasn't recognized, so its text is shown as read in Felix Emberfield's profile.",
  "Check | Omar Glimmerstone | No report card PDFs for Omar Glimmerstone in the PDF folder yet.",
];
const rowsOf = (w) => problems(w).map((r) => r.slice(0, 3).join(" | "));

test("practice data: Check my data lists the planted questionnaire, folder and file-name problems and writes nothing to Drive", () => {
  const w = practiceWorld();
  const before = w.f.stats.mutations;
  const message = w.g.checkMyData();
  assert.strictEqual(w.f.stats.mutations, before, "nothing written to Drive");
  assert.strictEqual(message, "Checked: 10 students on your list, 58 PDFs (56 matched), 4 problems. Read the Problems tab, then run Build profiles. " +
    "Build profiles will make 3 new student folders. Ignored 2 items in the PDF folder that aren't PDFs.");
  assert.deepStrictEqual(rowsOf(w), PLANTED_CHECK);
});

test("practice data: Build profiles makes every profile in the right folder, with the planted problems and nothing else", () => {
  const w = practiceWorld();
  const [transcript] = w.f.findByName("Previous school transcript (demo)");
  const transcriptBefore = JSON.stringify(transcript);
  const message = w.g.buildProfiles();
  assert.strictEqual(message, "Done: 9 created, 0 updated, 0 unchanged, 1 skipped. 58 PDFs read (58 turned into text this run). 6 problems: read the Problems tab. " +
    "New folders made: 3. Ignored 2 items in the PDF folder that aren't PDFs.");
  assert.deepStrictEqual(rowsOf(w), PLANTED_BUILD);
  assert.strictEqual(JSON.stringify(w.f.items.get(transcript.id)), transcriptBefore, "the transcript is untouched");

  // One Doc per student, directly in a folder that matches them.
  const [classFolder] = w.f.findByName("Class of 2028 (demo)");
  const studentFolders = w.f.childrenOf(classFolder.id).filter((i) => i.kind === "folder");
  assert.deepStrictEqual(studentFolders.map((i) => i.name).sort(), [
    "Applewood, Ada (Addie)", "Copperleaf, Jonah", "Driftmoor, Priya", "Emberfield, Felix", "Fernhollow, Lena", "Glimmerstone, Omar",
    "Hazelbrook, Iris", "Inkwell, Mateo", "Lena Fernhollow", "O'Hollis, Maeve", "Theo Van Linden",
  ]);
  const docs = [...w.f.items.values()].filter((i) => / Profile$/.test(i.name) && i.name.includes(": "));
  assert.strictEqual(docs.length, 9);
  const expectedFolder = {
    "Applewood, Ada: Profile": "Applewood, Ada (Addie)", "Van Linden, Theo: Profile": "Theo Van Linden", "O'Hollis, Maeve: Profile": "O'Hollis, Maeve",
    "Copperleaf, Jonah: Profile": "Copperleaf, Jonah", "Driftmoor, Priya: Profile": "Driftmoor, Priya", "Emberfield, Felix: Profile": "Emberfield, Felix",
    "Glimmerstone, Omar: Profile": "Glimmerstone, Omar", "Hazelbrook, Iris: Profile": "Hazelbrook, Iris", "Inkwell, Mateo: Profile": "Inkwell, Mateo",
  };
  for (const doc of docs) assert.strictEqual(w.f.items.get(doc.parentId).name, expectedFolder[doc.name], doc.name);

  // Every end-of-term comment is in the right profile, word for word; no midterm comment is.
  const data = plain(w.g.practiceData_(12));
  const docOf = (i) => docs.find((d) => d.name === data.roster[i].last + ", " + data.roster[i].first + ": Profile");
  let checked = 0;
  for (const pdf of data.pdfs) {
    if (pdf.studentIndex < 0 || pdf.studentIndex === 6 || !pdf.comments.length) continue;
    const paragraphs = new Set(w.f.paragraphs(docOf(pdf.studentIndex).id).map((p) => p.text));
    for (const c of pdf.comments) {
      for (const para of c.comment.split("\n\n")) {
        if (pdf.kind === "midterm") assert.ok(!paragraphs.has(para), "midterm comment shown: " + para);
        else assert.ok(paragraphs.has(para), "missing from " + pdf.name + ": " + para);
        checked++;
      }
    }
  }
  assert.ok(checked > 300, "checked " + checked + " paragraphs");

  // Questionnaire answers are copied exactly, the "=" and "-" ones included.
  const mateo = w.f.docText(docOf(9).id);
  assert.match(mateo, /\n= equal parts /);
  assert.match(mateo, /\n- Work at the farm stand\n- Visit my grandparents\n- Read three books from my list\n/);
});

test("practice data: a second Build profiles reports every student unchanged, converts no PDF and lists every problem again", () => {
  const w = practiceWorld();
  w.g.buildProfiles();
  const converts = w.f.stats.converts;
  w.f.clock.advance(60 * 1000);
  const message = w.g.buildProfiles();
  assert.match(message, /^Done: 0 created, 0 updated, 9 unchanged, 1 skipped\. 58 PDFs read \(0 turned into text this run\)\. 6 problems: read the Problems tab\./);
  assert.strictEqual(w.f.stats.converts, converts);
  assert.deepStrictEqual(rowsOf(w), PLANTED_BUILD);
});

test("practice data: one changed answer and a note under My notes give 1 updated, the rest unchanged, the note kept", () => {
  const w = practiceWorld();
  w.g.buildProfiles();
  const rows = w.f.tab("Questionnaire");
  const r = rows.findIndex((x) => x[1] === "Priya");
  const c = rows[0].indexOf(QUESTIONS[14]);
  w.f.setCell("Questionnaire", r + 1, c + 1, "Working at the town library and learning to drive.");
  const docId = docIdOf(w, "Priya Driftmoor");
  w.f.typeAtEnd(docId, "Talked with Priya after the fair: interested in public health.");
  const message = w.g.buildProfiles();
  assert.match(message, /^Done: 0 created, 1 updated, 8 unchanged, 1 skipped\./);
  const text = w.f.docText(docId);
  assert.match(text, /\nWorking at the town library and learning to drive\.\n/);
  assert.ok(text.endsWith("## My notes\n\nTalked with Priya after the fair: interested in public health.\n"));
});

test("practice data: the whole flow on 130 students takes under 5 seconds", () => {
  const started = Date.now();
  const w = practiceWorld(130);
  const check = w.g.checkMyData();
  assert.match(check, /^Checked: 128 students on your list, /);
  const first = w.g.buildProfiles();
  assert.match(first, /^Done: 127 created, 0 updated, 0 unchanged, 1 skipped\./);
  const second = w.g.buildProfiles();
  assert.match(second, /^Done: 0 created, 0 updated, 127 unchanged, 1 skipped\. \d+ PDFs read \(0 turned into text this run\)\./);
  const seconds = (Date.now() - started) / 1000;
  assert.ok(seconds < 5, "took " + seconds + " s");
});
