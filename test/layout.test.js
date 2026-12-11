// Tests for SundialLayout.gs on the practice layout, including the messy
// shapes text recognition produces. All report cards here are made up.
const test = require("node:test");
const assert = require("node:assert");
const { loadGs, plain } = require("./helpers/load");

const ctx = loadGs();

const CLEAN = [
  "PRACTICE REPORT CARD: made-up student. Not from Sundial.",
  "Student: Applewood, Ada",
  "Class of 2028",
  "Term: Fall 2025 End of Term",
  "Course: English 10",
  "Teacher: Mr. Example",
  "Grade: B+",
  "Comment:",
  "Ada has grown into one of the most careful readers in our section.",
  "Her essay on the war poets made an original argument. It was well supported.",
  "Course: Biology",
  "Teacher: Ms. Tamarind",
  "Grade: A-",
  "Comment:",
  "Ada approaches the lab with patience.",
].join("\n");

test.describe("findStudentName", () => {
  test("reads the name after Student:", () => {
    assert.strictEqual(ctx.findStudentName(CLEAN), "Applewood, Ada");
  });

  test("copes with stray spaces and the name on the next line", () => {
    assert.strictEqual(ctx.findStudentName("PRACTICE REPORT CARD: made-up student. Not from Sundial.\n  Student  :   Applewood,   Ada  \n"), "Applewood, Ada");
    assert.strictEqual(ctx.findStudentName("Student:\n\nO'Hollis, Maeve\nClass of 2028"), "O'Hollis, Maeve");
  });

  test("returns null when there's no Student line", () => {
    assert.strictEqual(ctx.findStudentName("Report for Felix Emberfield\nSemester One"), null);
    assert.strictEqual(ctx.findStudentName(""), null);
  });
});

test.describe("splitComments", () => {
  test("reads term, course, teacher and comment, and leaves out the banner and grades", () => {
    const items = plain(ctx.splitComments(CLEAN));
    assert.deepStrictEqual(items, [
      {
        term: "Fall 2025 End of Term", course: "English 10", teacher: "Mr. Example",
        comment: "Ada has grown into one of the most careful readers in our section.\n\nHer essay on the war poets made an original argument. It was well supported.",
      },
      { term: "Fall 2025 End of Term", course: "Biology", teacher: "Ms. Tamarind", comment: "Ada approaches the lab with patience." },
    ]);
    const all = JSON.stringify(items);
    assert.ok(!all.includes("B+") && !all.includes("PRACTICE REPORT CARD") && !all.includes("Class of"));
  });

  test("copes with extra blank lines, a line split in two, a page footer between paragraphs and stray spaces", () => {
    const messy = [
      "PRACTICE REPORT CARD: made-up student. Not from Sundial.",
      "",
      "Student:  Applewood, Ada",
      "Class of 2028",
      "",
      "",
      "Term:   Fall 2025 End of Term",
      "Course: English 10 ",
      "Teacher:  Mr. Example",
      "Grade : B+",
      "Comment :",
      "",
      "Ada has grown into one of the most",
      "careful readers in   our section.",
      "",
      "Practice report card · page 1",
      "",
      "Her essay on the war poets made an original argument.",
      "  It was well supported.  ",
      "Course: Biology",
      "Teacher: Ms. Tamarind",
      "Grade: A-",
      "Comment:",
      "Ada approaches the lab",
      "Practice report card - page 2",
      "with patience.",
    ].join("\n");
    const items = plain(ctx.splitComments(messy));
    assert.strictEqual(items.length, 2);
    assert.strictEqual(items[0].course, "English 10");
    assert.strictEqual(items[0].comment, "Ada has grown into one of the most careful readers in our section.\n\nHer essay on the war poets made an original argument.\n\nIt was well supported.");
    assert.strictEqual(items[1].comment, "Ada approaches the lab with patience.");
    assert.ok(!JSON.stringify(items).includes("page"));
  });

  test("handles several terms in one file and returns the term on every item", () => {
    const text = [
      "Student: Applewood, Ada",
      "Term: Fall 2025 End of Term", "Course: English 10", "Teacher: Ms. Quarry", "Grade: A", "Comment:", "First term comment.",
      "Term: Winter 2026 End of Term", "Course: English 10", "Teacher: Ms. Quarry", "Grade: A", "Comment:", "Second term comment.",
      "Course: Algebra II", "Teacher: Dr. Lantern", "Grade: B", "Comment:", "Math comment.",
    ].join("\r\n");
    const items = plain(ctx.splitComments(text));
    assert.deepStrictEqual(items.map((i) => [i.term, i.course, i.comment]), [
      ["Fall 2025 End of Term", "English 10", "First term comment."],
      ["Winter 2026 End of Term", "English 10", "Second term comment."],
      ["Winter 2026 End of Term", "Algebra II", "Math comment."],
    ]);
  });

  test("a comment on the same line as Comment: is kept", () => {
    const items = plain(ctx.splitComments("Term: Fall 2025 End of Term\nCourse: Chorus\nTeacher: Mr. Whitlock\nComment: Sings with care. Listens well.\n"));
    assert.strictEqual(items[0].comment, "Sings with care. Listens well.");
  });

  test("returns null for a layout it doesn't know", () => {
    const rng = ctx.practiceRandom_(1);
    const other = ctx.practiceOtherLayoutLines_(rng, { first: "Felix", last: "Emberfield", pronouns: "he" }).join("\n");
    assert.strictEqual(ctx.splitComments(other), null);
    assert.strictEqual(ctx.findStudentName(other), null);
    assert.strictEqual(ctx.splitComments(""), null);
  });

  test("reads every practice report card back word for word, footers and all", () => {
    const rng = ctx.practiceRandom_(ctx.PRACTICE_SEED);
    const roster = ctx.practiceRoster_(12, rng);
    const pdfs = plain(ctx.practicePdfs_(rng, roster));
    let footers = 0;
    for (const pdf of pdfs) {
      if (pdf.kind === "no text" || pdf.kind === "different layout") continue;
      const text = pdf.lines.join("\n");
      footers += pdf.lines.filter((l) => /page \d+$/.test(l)).length;
      assert.deepStrictEqual(plain(ctx.splitComments(text)), pdf.comments, pdf.name);
      assert.match(ctx.findStudentName(text), /^[A-Z][A-Za-z' ]+, [A-Z][a-z]+$/);
    }
    assert.ok(footers > 0, "some practice report cards should carry a page footer");
  });
});

test.describe("termOrder", () => {
  test("sorts terms newest first, midterms before their end-of-term report", () => {
    const terms = ["Fall 2025 End of Term", "Winter 2026 Midterm", "Fall 2026 End of Term", "Spring 2026 End of Term", "Winter 2026 End of Term", "Fall 2026 Midterm"];
    const sorted = terms.slice().sort((a, b) => ctx.termOrder(b) - ctx.termOrder(a));
    assert.deepStrictEqual(sorted, ["Fall 2026 End of Term", "Fall 2026 Midterm", "Spring 2026 End of Term", "Winter 2026 End of Term", "Winter 2026 Midterm", "Fall 2025 End of Term"]);
  });

  test("returns null for a label it can't read", () => {
    assert.strictEqual(ctx.termOrder("Semester One"), null);
    assert.strictEqual(ctx.termOrder(""), null);
    assert.notStrictEqual(ctx.termOrder("2026 Spring Interim"), null);
  });
});
