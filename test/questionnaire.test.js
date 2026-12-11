// Tests for reading Settings (Config.gs) and the questionnaire (Questionnaire.gs):
// finding columns by keyword, reading names, sections and questions, and
// skipping rows that can't be told apart. All students here are made up.
const test = require("node:test");
const assert = require("node:assert");
const { loadGs, plain } = require("./helpers/load");
const QUESTIONS = require("./helpers/questions");

const ctx = loadGs();

// A config read from a Settings tab holding the defaults, with some values changed.
function configWith(changes = {}) {
  const rows = plain(ctx.settingsRows_());
  for (const row of rows) {
    if (Object.prototype.hasOwnProperty.call(changes, row[0])) row[1] = changes[row[0]];
  }
  return ctx.readConfig_(rows);
}

// Asserts that fn stops the run, and that the stop message contains every given piece.
function assertStops(fn, ...pieces) {
  assert.throws(fn, (err) => {
    assert.ok(err.isStop, "expected a plain-English stop, got: " + err.message);
    const text = err.problem + " " + err.todo;
    for (const piece of pieces) assert.ok(text.includes(piece), `"${text}" should mention "${piece}"`);
    return true;
  });
}

const ID_HEADERS = ["Student ID", "First name", "Last name", "Email", "Grad year", "Counselor"];

function sheet(headers, rows) {
  return [headers].concat(rows);
}

test.describe("Settings", () => {
  test("the defaults read back without warnings", () => {
    const cfg = plain(ctx.defaultConfig_());
    assert.deepStrictEqual(cfg.warnings, []);
    assert.strictEqual(cfg.questionnaireTab, "Questionnaire");
    assert.strictEqual(cfg.includeMidterms, false);
    assert.deepStrictEqual(cfg.midtermWords, ["midterm", "mid-term", "interim", "progress"]);
    assert.strictEqual(cfg.stopAfterSeconds, 270);
    assert.strictEqual(cfg.newFolderNames, "Last, First");
    assert.strictEqual(cfg.sectionSeparator, "|");
    assert.strictEqual(cfg.aiHighlights, false);
    assert.strictEqual(cfg.cloudRegion, "us-central1");
    assert.strictEqual(cfg.columns.gradYear, "grad year or class of");
  });

  test("typed words are read ignoring case and spaces at the ends", () => {
    const cfg = configWith({ "Include midterm comments": "  yES ", "New folder names": " first   LAST " });
    assert.strictEqual(cfg.includeMidterms, true);
    assert.strictEqual(cfg.newFolderNames, "First Last");
    assert.strictEqual(cfg.warnings.length, 0);
  });

  test("a value that isn't allowed falls back to the default with a warning", () => {
    const cfg = plain(configWith({ "Include midterm comments": "sometimes", "Stop after (seconds)": "lots" }));
    assert.strictEqual(cfg.includeMidterms, false);
    assert.strictEqual(cfg.stopAfterSeconds, 270);
    assert.strictEqual(cfg.warnings.length, 2);
    assert.match(cfg.warnings[0].problem, /"sometimes" isn't a value Include midterm comments can take/);
    assert.strictEqual(cfg.warnings[0].severity, "Check");
  });

  test("a missing row falls back to the default with a warning", () => {
    const rows = plain(ctx.settingsRows_()).filter((r) => r[0] !== "Midterm words");
    const cfg = plain(ctx.readConfig_(rows));
    assert.deepStrictEqual(cfg.midtermWords, ["midterm", "mid-term", "interim", "progress"]);
    assert.match(cfg.warnings[0].problem, /Settings has no row for Midterm words/);
  });

  test("problems survive being stored in a cell and read back", () => {
    const p = ctx.makeProblem_("Check", "Ada Applewood", "Two different comments for English 10, Fall 2025 End of Term: both shown.", "Read both.");
    const back = plain(ctx.parseStoredProblems_(ctx.formatStoredProblem_(p) + "\nnot a problem line", "Ada Applewood"));
    assert.deepStrictEqual(back, [plain(p)]);
  });
});

test.describe("finding columns by keyword", () => {
  test("ignores case, runs of spaces and line breaks in the header", () => {
    const headers = ["STUDENT\n  ID", "First   Name", "last name *"];
    assert.strictEqual(ctx.findColumn_(headers, "student id").index, 0);
    assert.strictEqual(ctx.findColumn_(headers, "first name").index, 1);
    assert.strictEqual(ctx.findColumn_(headers, "last name").index, 2);
  });

  test("tries \"or\" alternatives in order and uses the first that matches one header", () => {
    assert.strictEqual(ctx.findColumn_(["Name", "Class of"], "grad year or class of").index, 1);
    assert.strictEqual(ctx.findColumn_(["Grad Year", "Class of"], "grad year or class of").index, 0);
    assert.strictEqual(ctx.findColumn_(["Email"], "grad year or class of").index, -1);
  });

  test("a header equal to the keyword wins over headers that only contain it", () => {
    const headers = ["Did your counselor help?", "Counselor"];
    assert.strictEqual(ctx.findColumn_(headers, "counselor").index, 1);
  });

  test("blank headers are ignored", () => {
    assert.strictEqual(ctx.findColumn_(["", "  ", "Email"], "email").index, 2);
  });

  test("a missing required name keyword stops the run and names it", () => {
    const cfg = configWith();
    assertStops(() => ctx.readColumns_(["Student ID", "Given"], cfg), "first name", "last name", "student name or full name or name");
  });

  test("a keyword matching two headers stops the run and names it", () => {
    const cfg = configWith();
    assertStops(() => ctx.readColumns_(["Student ID", "First name", "Last name", "Student email", "Parent email"], cfg),
      "\"email\"", "Column: Email", "Student email", "Parent email");
  });

  test("neither a Student ID nor an Email column stops the run", () => {
    const cfg = configWith();
    assertStops(() => ctx.readColumns_(["First name", "Last name", "Grad year"], cfg),
      "The questionnaire needs a Student ID column or an Email column so each student can be told apart.",
      "Set the keyword under Column: Student ID or Column: Email in Settings.");
  });

  test("Student ID is the key when both Student ID and Email exist; Email otherwise", () => {
    const cfg = configWith();
    assert.strictEqual(ctx.readColumns_(["Email", "Student ID", "First name", "Last name"], cfg).keyLabel, "Student ID");
    assert.strictEqual(ctx.readColumns_(["Email", "First name", "Last name"], cfg).keyLabel, "email");
  });

  test("the preferred-name keyword doesn't trip over question 1 or question 4", () => {
    const cfg = configWith();
    const layout = ctx.readColumns_(ID_HEADERS.concat(QUESTIONS), cfg);
    assert.strictEqual(layout.preferredName, -1);
    const shown = layout.questions.map((q) => q.question);
    assert.ok(shown.includes("4. Preferred pronouns:"));
    assert.ok(shown.includes("1. Full name (first, middle, last, preferred):"));
  });

  test("every non-identity, non-skip column is a question, in order, with the trailing star removed", () => {
    const cfg = configWith();
    const headers = ["Timestamp", "Student ID", "First name", "Last name"].concat(QUESTIONS.map((q) => q + " *"));
    const layout = plain(ctx.readColumns_(headers, cfg));
    assert.strictEqual(layout.questions.length, 22);
    assert.deepStrictEqual(layout.questions.map((q) => q.question), QUESTIONS);
    assert.ok(layout.questions.every((q) => q.section === "Answers"));
  });

  test("Skip columns with: columns whose header contains a skip keyword aren't questions", () => {
    const cfg = configWith({ "Skip columns with": "timestamp, date completed, internal" });
    const layout = plain(ctx.readColumns_(["Student ID", "First name", "Last name", "Date Completed", "Internal note", "2. Place of birth:"], cfg));
    assert.deepStrictEqual(layout.questions.map((q) => q.question), ["2. Place of birth:"]);
  });
});

test.describe("reading students", () => {
  test("rows become students with answers in sections, in order", () => {
    const cfg = configWith();
    const values = sheet(["Student ID", "First name", "Last name", "Background | 2. Place of birth: *", "Background | 3. Citizenship: *", "College | 20. Possible college major or area of study:"], [
      ["S1001", "Ada", "Applewood", "Hartford, Connecticut", "United States", "Biology"],
    ]);
    const result = plain(ctx.readStudents_(values, cfg));
    assert.strictEqual(result.students.length, 1);
    const s = result.students[0];
    assert.strictEqual(s.key, "S1001");
    assert.strictEqual(s.displayName, "Ada Applewood");
    assert.deepStrictEqual(s.sections, [
      { name: "Background", questions: [{ question: "2. Place of birth:", answer: "Hartford, Connecticut" }, { question: "3. Citizenship:", answer: "United States" }] },
      { name: "College", questions: [{ question: "20. Possible college major or area of study:", answer: "Biology" }] },
    ]);
  });

  test("headers without the separator go in a section called Answers", () => {
    const cfg = configWith();
    const values = sheet(["Student ID", "First name", "Last name", "2. Place of birth:", "Extra | 3. Citizenship:"], [["S1", "Ada", "Applewood", "Here", "There"]]);
    const s = plain(ctx.readStudents_(values, cfg)).students[0];
    assert.deepStrictEqual(s.sections.map((x) => x.name), ["Answers", "Extra"]);
  });

  test("Leave out questions with: the question is read but kept out of the student's answers", () => {
    const cfg = configWith({ "Leave out questions with": "race, financial aid" });
    const values = sheet(["Student ID", "First name", "Last name"].concat(QUESTIONS), [["S1", "Ada", "Applewood"].concat(QUESTIONS.map((q, i) => "answer " + (i + 1)))]);
    const s = plain(ctx.readStudents_(values, cfg)).students[0];
    const shown = s.sections[0].questions.map((q) => q.question);
    assert.strictEqual(shown.length, 20);
    assert.ok(!shown.some((q) => q.includes("race/ethnicity")));
    assert.ok(!shown.some((q) => q.includes("financial aid")));
  });

  test("blank rows are skipped and counted; all-blank answers still make a student", () => {
    const cfg = configWith();
    const values = sheet(["Student ID", "First name", "Last name", "2. Place of birth:"], [
      ["", "", "", ""],
      ["S1", "Ada", "Applewood", ""],
      ["", " ", "", "stray text"],
    ]);
    const result = plain(ctx.readStudents_(values, cfg));
    assert.strictEqual(result.blankRows, 2);
    assert.strictEqual(result.students.length, 1);
    assert.strictEqual(result.students[0].hasAnswers, false);
  });

  test("a row with a key but no name, and a row with a name but no key, are skipped and listed", () => {
    const cfg = configWith();
    const values = sheet(["Student ID", "First name", "Last name"], [["S1", "", ""], ["", "Ada", "Applewood"]]);
    const result = plain(ctx.readStudents_(values, cfg));
    assert.strictEqual(result.students.length, 0);
    assert.deepStrictEqual(result.problems.map((p) => p.severity), ["Skipped", "Skipped"]);
    assert.match(result.problems[0].problem, /Row 2 has a Student ID \(S1\) but no name\. Skipped\./);
    assert.match(result.problems[1].problem, /Row 3 \(Ada Applewood\) has no Student ID\. Skipped\./);
  });

  test("two rows sharing a key are both skipped", () => {
    const cfg = configWith();
    const values = sheet(["Student ID", "First name", "Last name"], [
      ["S1004", "Ada", "Applewood"], ["S1005", "Theo", "Birchwhistle"], ["s1004 ", "Maeve", "Copperleaf"],
    ]);
    const result = plain(ctx.readStudents_(values, cfg));
    assert.deepStrictEqual(result.students.map((s) => s.key), ["S1005"]);
    assert.strictEqual(result.problems.length, 1);
    assert.strictEqual(result.problems[0].problem, "Two questionnaire rows share the ID S1004. Skipped both.");
    assert.strictEqual(result.problems[0].where, "Questionnaire rows 2 and 4");
  });

  test("the counselor filter builds only matching rows and counts the rest", () => {
    const cfg = configWith({ "Only build for counselor": "  mr. EXAMPLE " });
    const values = sheet(ID_HEADERS, [
      ["S1", "Ada", "Applewood", "a@example.org", "2028", "Mr. Example"],
      ["S2", "Theo", "Birchwhistle", "t@example.org", "2028", "Ms. Sample"],
    ]);
    const result = plain(ctx.readStudents_(values, cfg));
    assert.deepStrictEqual(result.students.map((s) => s.onList), [true, false]);
    assert.strictEqual(result.notOnList, 1);
    assert.strictEqual(result.problems.length, 0);
  });

  test("a counselor filter without a Counselor column stops the run", () => {
    const cfg = configWith({ "Only build for counselor": "Mr. Example" });
    const values = sheet(["Student ID", "First name", "Last name"], [["S1", "Ada", "Applewood"]]);
    assertStops(() => ctx.readStudents_(values, cfg), "Only build for counselor", "counselor");
  });
});

test.describe("names read from one column", () => {
  test("with a comma: Last, First Middle", () => {
    assert.deepStrictEqual(plain(ctx.parseFullName_("Applewood, Ada Marie")),
      { first: "Ada", middle: "Marie", last: "Applewood", preferred: "", manyWords: false });
  });

  test("without a comma: first word first, last word last, middle names between", () => {
    assert.deepStrictEqual(plain(ctx.parseFullName_("Ada Marie Applewood")),
      { first: "Ada", middle: "Marie", last: "Applewood", preferred: "", manyWords: false });
  });

  test("a preferred name in parentheses", () => {
    assert.deepStrictEqual(plain(ctx.parseFullName_("Ada Applewood (Addie)")),
      { first: "Ada", middle: "", last: "Applewood", preferred: "Addie", manyWords: false });
  });

  test("four words without parentheses are flagged", () => {
    const n = plain(ctx.parseFullName_("Ada Marie Applewood Addie"));
    assert.strictEqual(n.manyWords, true);
    assert.strictEqual(n.first, "Ada");
    assert.strictEqual(n.last, "Addie");
  });

  test("question 1 is both the name and a question, and the check problems are listed", () => {
    const cfg = configWith();
    const values = sheet(["Student ID"].concat(QUESTIONS.slice(0, 3)), [
      ["S1", "Ada Marie Applewood (Addie)", "Here", "There"],
      ["S2", "Theo James Birchwhistle Teddy", "Here", "There"],
    ]);
    const result = plain(ctx.readStudents_(values, cfg));
    assert.strictEqual(result.layout.nameMode, "single");
    const ada = result.students[0];
    assert.strictEqual(ada.first, "Ada");
    assert.strictEqual(ada.middle, "Marie");
    assert.strictEqual(ada.preferred, "Addie");
    assert.strictEqual(ada.sections[0].questions[0].answer, "Ada Marie Applewood (Addie)");
    assert.strictEqual(ctx.studentTitle_(result.students[0]), "Ada Applewood (Addie)");
    const problems = result.problems.map((p) => p.problem);
    assert.deepStrictEqual(problems, [
      "Name read from one column: check it.",
      "Theo Teddy: four or more words without parentheses, so the first and last name may be read wrong.",
    ]);
  });

  test("a single Name column whose header is exactly the keyword is not shown as a question", () => {
    const cfg = configWith();
    const layout = plain(ctx.readColumns_(["Student ID", "Student name", "2. Place of birth:"], cfg));
    assert.strictEqual(layout.nameIsQuestion, false);
    assert.deepStrictEqual(layout.questions.map((q) => q.question), ["2. Place of birth:"]);
  });

  test("names from one column match folders and PDFs the same way", () => {
    const cfg = configWith();
    const values = sheet(["Student ID", "Full name"], [["S1", "Ada Marie Applewood (Addie)"]]);
    const students = ctx.readStudents_(values, cfg).students;
    for (const name of ["Applewood, Ada", "Applewood, Addie", "Ada Marie Applewood", "Applewood, Ada (Addie)"]) {
      assert.deepStrictEqual(plain(ctx.studentsMatchingName_(name, students)), [0], name);
    }
    assert.deepStrictEqual(plain(ctx.studentsMatchingName_("Ada Applewood-Smith", students)), []);
  });
});
