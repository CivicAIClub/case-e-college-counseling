// Tests for Match.gs: normalizing names, matching names, PDFs and folders to
// students, and never guessing. All names are made up.
const test = require("node:test");
const assert = require("node:assert");
const { loadGs, plain } = require("./helpers/load");

const ctx = loadGs();

function student(fields) {
  return Object.assign({ studentId: "", first: "", middle: "", last: "", preferred: "" }, fields);
}

const ADA = student({ studentId: "S1001", first: "Ada", middle: "Marie", last: "Applewood", preferred: "Addie" });
const THEO = student({ studentId: "S1002", first: "Theo", last: "Van Linden" });
const MAEVE = student({ studentId: "S1003", first: "Maeve", last: "O'Hollis" });
const ADA_SMITH = student({ studentId: "S1004", first: "Ada", last: "Applewood-Smith" });

function students() {
  // Fresh copies, because the matcher keeps each student's word sets on the object.
  return [ADA, THEO, MAEVE].map((s) => Object.assign({}, s));
}

test.describe("normalizing names", () => {
  test("lowercase, parentheses dropped, apostrophes dropped, commas and periods dropped, hyphens and underscores to spaces", () => {
    assert.deepStrictEqual(plain(ctx.nameWords_("O'Hollis, Maeve (May)")), ["ohollis", "maeve"]);
    assert.deepStrictEqual(plain(ctx.nameWords_("O’Hollis")), ["ohollis"]);
    assert.deepStrictEqual(plain(ctx.nameWords_("Applewood-Smith,  Ada J.")), ["applewood", "smith", "ada", "j"]);
    assert.deepStrictEqual(plain(ctx.nameWords_("Van_Linden Theo")), ["van", "linden", "theo"]);
  });

  test("file names split into runs of letters and digits after apostrophes are dropped", () => {
    assert.deepStrictEqual(plain(ctx.fileNameWords_("O'Hollis_Maeve_Fall2025 (1).pdf")), ["ohollis", "maeve", "fall2025", "1", "pdf"]);
  });
});

test.describe("matching a name to a student", () => {
  test("\"Last, First\", \"First Last\", middle names and the preferred name all match", () => {
    const list = students();
    for (const name of ["Applewood, Ada", "Ada Applewood", "Ada Marie Applewood", "Applewood, Addie", "Addie Applewood", "Applewood, Ada (Addie)"]) {
      assert.deepStrictEqual(plain(ctx.studentsMatchingName_(name, list)), [0], name);
    }
    assert.deepStrictEqual(plain(ctx.studentsMatchingName_("Van Linden, Theo", list)), [1]);
    assert.deepStrictEqual(plain(ctx.studentsMatchingName_("Theo Van Linden", list)), [1]);
    assert.deepStrictEqual(plain(ctx.studentsMatchingName_("O'Hollis, Maeve", list)), [2]);
    assert.deepStrictEqual(plain(ctx.studentsMatchingName_("Maeve OHollis", list)), [2]);
  });

  test("near misses never match", () => {
    const list = students();
    for (const name of ["Ada Applewood-Smith", "Ada Applewoods", "Applewood", "Ada", "Theo Linden", "Ada Marie", "Adam Applewood"]) {
      assert.deepStrictEqual(plain(ctx.studentsMatchingName_(name, list)), [], name);
    }
  });

  test("a name that fits two students matches both, so the caller skips it", () => {
    const twins = [student({ first: "Ada", last: "Applewood" }), student({ first: "Ada", last: "Applewood" })];
    assert.deepStrictEqual(plain(ctx.studentsMatchingName_("Applewood, Ada", twins)), [0, 1]);
  });
});

test.describe("matching a PDF by its file name", () => {
  test("by Student ID as a whole word", () => {
    const m = plain(ctx.matchPdfFileName_("report S1002 fall.pdf", students()));
    assert.deepStrictEqual(m, { index: 1, how: "Student ID in the file name" });
    assert.strictEqual(ctx.matchPdfFileName_("report S10021.pdf", students()).index, -1);
  });

  test("by the student's name words", () => {
    assert.strictEqual(ctx.matchPdfFileName_("Applewood_Ada_Fall_2025_End_of_Term.pdf", students()).index, 0);
    assert.strictEqual(ctx.matchPdfFileName_("Addie Applewood winter.pdf", students()).index, 0);
    assert.strictEqual(ctx.matchPdfFileName_("Van_Linden_Theo_Spring_2026.pdf", students()).index, 1);
    assert.strictEqual(ctx.matchPdfFileName_("O'Hollis_Maeve_Fall_2026.pdf", students()).index, 2);
  });

  test("a file name that doesn't say whose it is", () => {
    assert.deepStrictEqual(plain(ctx.matchPdfFileName_("report_card (3).pdf", students())), { index: -1, how: "", several: false });
  });

  test("a file name that fits two students isn't matched", () => {
    const list = students().concat([Object.assign({}, ADA_SMITH)]);
    // "Applewood-Smith Ada" holds both Ada Applewood's and Ada Applewood-Smith's name words.
    const m = plain(ctx.matchPdfFileName_("Applewood-Smith Ada report.pdf", list));
    assert.strictEqual(m.index, -1);
    assert.strictEqual(m.several, true);
  });

  test("two different IDs in one file name fall through to the name rule", () => {
    assert.strictEqual(ctx.matchPdfFileName_("S1001 S1002 Applewood Ada.pdf", students()).index, 0);
    assert.strictEqual(ctx.matchPdfFileName_("S1001 S1002.pdf", students()).index, -1);
  });
});

test.describe("matching student folders", () => {
  test("one, none and two matches", () => {
    const list = students();
    const result = plain(ctx.matchFolders_(["Applewood, Ada (Addie)", "Theo Van Linden", "Van Linden, Theo", "Old files"], list));
    assert.deepStrictEqual(result, [
      { status: "one", folders: [0] },
      { status: "several", folders: [1, 2] },
      { status: "none", folders: [] },
    ]);
  });

  test("a folder that matches two students belongs to neither", () => {
    const twins = [student({ first: "Ada", last: "Applewood" }), student({ first: "Ada", last: "Applewood" })];
    const result = plain(ctx.matchFolders_(["Applewood, Ada"], twins));
    assert.deepStrictEqual(result.map((r) => r.status), ["shared", "shared"]);
  });

  test("new folder names follow the setting", () => {
    assert.strictEqual(ctx.newFolderName_(THEO, "Last, First"), "Van Linden, Theo");
    assert.strictEqual(ctx.newFolderName_(THEO, "First Last"), "Theo Van Linden");
  });
});

test.describe("matching a PDF by the name inside it", () => {
  test("the name after Student: matches exactly one student", () => {
    const m = plain(ctx.matchPdfText_("PRACTICE REPORT CARD: made-up student. Not from Sundial.\nStudent: Applewood, Ada\nClass of 2028", students()));
    assert.deepStrictEqual(m, { index: 0, name: "Applewood, Ada", reason: "" });
  });

  test("skip cases: no name inside, a name that's nobody, a name that's two students", () => {
    assert.strictEqual(plain(ctx.matchPdfText_("Report for Felix Emberfield", students())).reason, "no name");
    assert.strictEqual(plain(ctx.matchPdfText_("Student: Marchbank, Zinnia", students())).reason, "none");
    const twins = [student({ first: "Ada", last: "Applewood" }), student({ first: "Ada", last: "Applewood" })];
    assert.strictEqual(plain(ctx.matchPdfText_("Student: Applewood, Ada", twins)).reason, "several");
    assert.strictEqual(plain(ctx.matchPdfText_("", students())).reason, "no name");
  });
});
