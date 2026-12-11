// Tests for PracticeData.gs: the seeded generator (identical on every run,
// every planted case present, only @example.org emails, answers within the
// form's limits) and the Make practice data menu item against the fakes.
const test = require("node:test");
const assert = require("node:assert");
const { loadGs, plain } = require("./helpers/load");
const { createFakes, MIME } = require("./helpers/fakes");
const QUESTIONS = require("./helpers/questions");

const ctx = loadGs();
const data = plain(ctx.practiceData_(12));
const header = data.questionnaire[0];
const rows = data.questionnaire.slice(1);
const Q = (n) => header.indexOf(QUESTIONS[n - 1]);
const byFirst = (first) => rows.find((r) => r[1] === first);
const words = (text) => String(text).split(/\s+/).filter(Boolean).length;

test.describe("the practice generator", () => {
  test("gives identical data on every run", () => {
    assert.deepStrictEqual(plain(ctx.practiceData_(12)), data);
    assert.deepStrictEqual(plain(ctx.practiceData_()), data, "12 by default");
    assert.deepStrictEqual(JSON.stringify(plain(ctx.practiceData_(130))), JSON.stringify(plain(loadGs().practiceData_(130))));
  });

  test("uses the 22 questions word for word, after the identity columns", () => {
    assert.deepStrictEqual(header, ["Student ID", "First name", "Last name", "Email", "Grad year", "Counselor"].concat(QUESTIONS));
    assert.deepStrictEqual(plain(ctx.NAVIANCE_QUESTIONS), QUESTIONS);
    assert.ok(!header.some((h) => /\*/.test(h)), "no star in the headers");
  });

  test("makes 12 made-up juniors in the Class of 2028 across two counselors", () => {
    assert.strictEqual(rows.length, 12);
    assert.ok(rows.every((r) => r[4] === 2028), "Grad year is a number, the way an import gives it");
    assert.deepStrictEqual([...new Set(rows.map((r) => r[5]))].sort(), ["Mr. Example", "Ms. Sample"]);
    assert.ok(rows.every((r) => /^S\d{4}$/.test(r[0])));
  });

  test("uses no email outside @example.org, anywhere", () => {
    for (const n of [12, 130]) {
      const all = JSON.stringify(plain(ctx.practiceData_(n)));
      const emails = all.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/g) || [];
      assert.ok(emails.length >= n - 1);
      for (const e of emails) assert.match(e, /@example\.org$/, e);
    }
  });

  test("keeps answers within the form's limits", () => {
    for (const n of [12, 130]) {
      const all = plain(ctx.practiceData_(n)).questionnaire.slice(1);
      for (const r of all) {
        for (let q = 1; q <= 20; q++) assert.ok(String(r[Q(q)]).length <= 250, r[1] + " question " + q);
        assert.ok(["Yes", "No", "Unknown", ""].includes(r[Q(21)]), r[1] + " question 21");
        assert.ok(r[Q(22)].length <= 5000, r[1] + " autobiography");
        assert.ok(words(r[Q(22)]) <= 620, r[1] + " autobiography is about 600 words at most");
      }
    }
    const autobiographies = rows.map((r) => r[Q(22)]).filter(Boolean);
    assert.ok(autobiographies.some((a) => words(a) >= 500), "some are long");
    assert.ok(autobiographies.some((a) => a.split(/(?<=\.)\s+/).length === 2), "one is two sentences");
    assert.ok(autobiographies.some((a) => a.includes("\n\n")), "long ones are in paragraphs");
  });

  test("question 1 holds full names in different shapes", () => {
    const fullNames = rows.map((r) => r[Q(1)]);
    assert.ok(fullNames.includes("Ada Marie Applewood (Addie)"), "middle and preferred");
    assert.ok(fullNames.includes("Mateo Inkwell (Teo)"), "preferred in parentheses");
    assert.ok(fullNames.includes("Maeve Rose O'Hollis"), "middle name");
    assert.ok(fullNames.includes("Theo Van Linden"), "neither");
  });

  test("plants every questionnaire case", () => {
    assert.ok(rows.some((r) => r[2] === "O'Hollis"), "an apostrophe");
    assert.ok(rows.some((r) => r[2] === "Van Linden"), "a two-word last name");
    const shared = rows.filter((r) => r[0] === "S1011").map((r) => r[1]);
    assert.deepStrictEqual(shared, ["Wren", "Kofi"], "two rows share one ID");
    const iris = byFirst("Iris");
    assert.ok(QUESTIONS.every((q) => iris[header.indexOf(q)] === ""), "Iris's answers are all blank");
    const mateo = byFirst("Mateo");
    assert.ok(mateo.slice(6).some((a) => String(a).startsWith("=")), "an answer starting with =");
    assert.ok(mateo.slice(6).some((a) => String(a).startsWith("-")), "an answer starting with -");
  });

  test("plants every PDF case", () => {
    const pdfs = data.pdfs;
    const names = pdfs.map((p) => p.name);
    const roster = data.roster;
    // "report_card (3).pdf", matched by the name inside it.
    const unnamed = pdfs.find((p) => p.name === "report_card (3).pdf");
    assert.strictEqual(roster[unnamed.studentIndex].first, "Priya");
    assert.strictEqual(ctx.findStudentName(unnamed.lines.join("\n")), "Driftmoor, Priya");
    // A PDF for a student who isn't in the questionnaire.
    const stranger = pdfs.find((p) => p.studentIndex === -1);
    assert.strictEqual(stranger.name, "Marchbank_Zinnia_Fall_2025_End_of_Term.pdf");
    assert.ok(!roster.some((s) => s.last === "Marchbank"));
    // The same PDF downloaded twice under different names.
    const twice = pdfs.find((p) => p.kind === "downloaded twice");
    const original = pdfs.find((p) => p.name === twice.name.replace(" (1).pdf", ".pdf"));
    assert.notStrictEqual(twice.name, original.name);
    assert.deepStrictEqual(twice.lines, original.lines);
    // A PDF in a different made-up layout.
    const other = pdfs.find((p) => p.kind === "different layout");
    assert.strictEqual(ctx.splitComments(other.lines.join("\n")), null);
    // A PDF with no text at all.
    const empty = pdfs.find((p) => p.kind === "no text");
    assert.deepStrictEqual(empty.lines, []);
    assert.doesNotMatch(empty.html, /<p>/);
    // A student with no PDFs.
    assert.ok(!pdfs.some((p) => roster[p.studentIndex] && roster[p.studentIndex].first === "Omar"));
    assert.strictEqual(new Set(names).size, names.length, "every file name differs");
  });

  test("gives each student four end-of-term reports and two midterms, with 5 or 6 courses a term", () => {
    const roster = data.roster;
    for (let i = 0; i < roster.length; i++) {
      const mine = data.pdfs.filter((p) => p.studentIndex === i);
      if ([7, 10, 11].includes(i)) { assert.strictEqual(mine.length, 0); continue; }
      const terms = mine.filter((p) => p.kind === "end of term" || p.name === "report_card (3).pdf").map((p) => p.comments[0].term);
      assert.deepStrictEqual(terms.filter((t) => t.endsWith("End of Term")).sort(),
        ["Fall 2025 End of Term", "Fall 2026 End of Term", "Spring 2026 End of Term", "Winter 2026 End of Term"]);
      assert.strictEqual(mine.filter((p) => p.kind === "midterm").length, 2);
      for (const p of mine.filter((x) => x.comments.length)) assert.ok([5, 6].includes(p.comments.length));
    }
  });

  test("writes end-of-term comments in full paragraphs and midterm comments short and generic", () => {
    const end = data.pdfs.filter((p) => p.kind === "end of term").flatMap((p) => p.comments);
    const mid = data.pdfs.filter((p) => p.kind === "midterm").flatMap((p) => p.comments);
    const avg = (list) => list.reduce((n, c) => n + words(c.comment), 0) / list.length;
    assert.ok(avg(end) > 2 * avg(mid), "end-of-term comments are much longer");
    assert.ok(end.some((c) => c.comment.includes("\n\n")), "some have more than one paragraph");
    assert.ok(mid.every((c) => !c.comment.includes("\n\n")));
    const named = end.filter((c) => /\b(Ada|Theo|Maeve|Jonah|Priya|Felix|Lena|Iris|Mateo)\b/.test(c.comment));
    assert.ok(named.length > end.length / 2, "the student's first name is in many comments");
  });

  test("teacher comments and the autobiography mention the same activities", () => {
    const ada = data.roster[0];
    const comments = data.pdfs.filter((p) => p.studentIndex === 0).flatMap((p) => p.comments).map((c) => c.comment).join(" ");
    const autobiography = byFirst("Ada")[Q(22)];
    assert.ok(ada.activities.some((a) => comments.includes(a) && autobiography.includes(a)));
  });

  test("plans the student folders the spec asks for", () => {
    const folders = data.folders;
    assert.deepStrictEqual(folders.map((f) => f.name), [
      "Applewood, Ada (Addie)", "Theo Van Linden", "O'Hollis, Maeve", "Copperleaf, Jonah", "Driftmoor, Priya", "Emberfield, Felix",
      "Fernhollow, Lena", "Lena Fernhollow",
    ]);
    assert.deepStrictEqual(folders.filter((f) => f.transcript).map((f) => f.name), ["O'Hollis, Maeve"]);
    const cfg = ctx.readConfig_(plain(ctx.settingsRows_()));
    const students = ctx.readStudents_(data.questionnaire.map((r) => r.map(String)), cfg).students;
    const matches = plain(ctx.matchFolders_(folders.map((f) => f.name), students));
    const lena = students.findIndex((s) => s.first === "Lena");
    assert.strictEqual(matches[lena].status, "several", "two folders match Lena");
    const ada = students.findIndex((s) => s.first === "Ada");
    assert.strictEqual(matches[ada].status, "one");
  });

  test("reads back through the questionnaire reader with the default Settings", () => {
    const cfg = ctx.readConfig_(plain(ctx.settingsRows_()));
    const read = plain(ctx.readStudents_(data.questionnaire.map((r) => r.map(String)), cfg));
    assert.strictEqual(read.students.length, 10);
    assert.deepStrictEqual(read.problems.map((p) => p.problem), ["Two questionnaire rows share the ID S1011. Skipped both."]);
    assert.strictEqual(read.students[0].displayName, "Ada Applewood");
    assert.strictEqual(read.students[0].sections[0].questions.length, 22);
  });

  test("makes 130 students with different names when asked", () => {
    const big = plain(ctx.practiceData_(130));
    assert.strictEqual(big.questionnaire.length, 131);
    const names = big.roster.map((s) => s.first + " " + s.last);
    assert.strictEqual(new Set(names).size, 130);
    const ids = big.roster.map((s) => s.id);
    assert.strictEqual(new Set(ids).size, 129, "only the planted pair shares an ID");
  });

  test("practiceFit_ cuts at a word, never in the middle of one", () => {
    const long = ("word ".repeat(60)).trim();
    const fit = ctx.practiceFit_(long);
    assert.ok(fit.length <= 250);
    assert.ok(fit.endsWith("word"));
    assert.strictEqual(ctx.practiceFit_("short"), "short");
  });
});

test.describe("Make practice data (demo)", () => {
  function world() {
    const f = createFakes();
    const g = loadGs({ globals: f.globals });
    g.nowMs_ = () => f.clock.now;
    return { f, g };
  }

  test("makes the folders, PDFs and Questionnaire tab and fills in both links", () => {
    const { f, g } = world();
    const message = g.makePracticeData();
    assert.strictEqual(message,
      "Made practice data: 12 made-up students in the Questionnaire tab, 58 practice report card PDFs in \"Sundial PDFs (demo)\" and 8 student folders in \"Class of 2028 (demo)\", " +
      "all inside \"Profile Builder practice (demo)\" in the same Drive folder as this Sheet. The two folder links are filled in under Settings. Next: run Check my data, then Build profiles.");
    const [top] = f.findByName("Profile Builder practice (demo)");
    assert.strictEqual(top.parentId, f.root.id, "next to the Sheet");
    const [pdfFolder] = f.findByName("Sundial PDFs (demo)");
    const [classFolder] = f.findByName("Class of 2028 (demo)");
    assert.strictEqual(pdfFolder.parentId, top.id);
    assert.strictEqual(classFolder.parentId, top.id);

    const inPdfFolder = f.childrenOf(pdfFolder.id);
    assert.strictEqual(inPdfFolder.filter((i) => i.mimeType === MIME.PDF).length, 58);
    assert.deepStrictEqual(inPdfFolder.filter((i) => i.mimeType !== MIME.PDF).map((i) => i.name).sort(), ["Download notes (demo).txt", "Old downloads (demo)"]);
    const unnamed = inPdfFolder.find((i) => i.name === "report_card (3).pdf");
    assert.match(unnamed.pdfText, /^PRACTICE REPORT CARD: made-up student\. Not from Sundial\.\nStudent: Driftmoor, Priya\n/);
    assert.strictEqual(inPdfFolder.find((i) => i.name === "Copperleaf_Jonah_Winter_2026_scan.pdf").pdfText, "");

    // The PDF text after the HTML round trip is exactly the generator's lines.
    for (const entry of data.pdfs) {
      const file = inPdfFolder.find((i) => i.name === entry.name);
      assert.strictEqual(file.pdfText, entry.lines.join("\n"), entry.name);
    }

    const folders = f.childrenOf(classFolder.id).map((i) => i.name).sort();
    assert.deepStrictEqual(folders, data.folders.map((x) => x.name).sort());
    const [transcript] = f.findByName("Previous school transcript (demo)");
    assert.strictEqual(f.items.get(transcript.parentId).name, "O'Hollis, Maeve");
    assert.strictEqual(transcript.doc.paragraphs[0].text, "PRACTICE TRANSCRIPT: made-up student. Not a real record.");

    const settings = f.tab("Settings");
    const value = (key) => settings.find((r) => r[0] === key)[1];
    assert.strictEqual(value("PDF folder"), f.linkOf(pdfFolder));
    assert.strictEqual(value("Student folders"), f.linkOf(classFolder));
    assert.strictEqual(value("Stop after (seconds)"), 270, "other settings kept");
    const tab = f.tab("Questionnaire");
    assert.strictEqual(tab.length, 13);
    assert.deepStrictEqual(tab[0], header);
    const mateo = tab.find((r) => r[1] === "Mateo");
    assert.ok(mateo.some((c) => String(c).startsWith("= equal parts")), "the apostrophe is dropped by Sheets, the text kept");
    assert.strictEqual(f.tab("Run log").length, 2);
  });

  test("refuses in a Sheet whose questionnaire tab has data, and touches nothing", () => {
    const { f, g } = world();
    f.setTab("Questionnaire", [["Student ID", "First name"], ["S1", "Ada"]]);
    const message = g.makePracticeData();
    assert.strictEqual(message, "Stopped. Make practice data only runs in a new, empty Sheet, so it can never mix practice files with real ones. " +
      "Make a new, empty Google Sheet, paste the script into it (see Try it in the README), and run Make practice data (demo) there.");
    assert.strictEqual(f.stats.mutations, 0);
    assert.deepStrictEqual(f.tab("Questionnaire"), [["Student ID", "First name"], ["S1", "Ada"]]);
  });

  test("refuses when either folder link is filled in", () => {
    for (const key of ["PDF folder", "Student folders"]) {
      const { f, g } = world();
      g.createTabOnce_("Settings", g.settingsRows_());
      const at = f.tab("Settings").findIndex((r) => r[0] === key);
      f.setCell("Settings", at + 1, 2, "https://fake.example/drive/folders/someFolder1");
      assert.match(g.makePracticeData(), /^Stopped\. Make practice data only runs in a new, empty Sheet/);
      assert.strictEqual(f.stats.mutations, 0);
      assert.strictEqual(f.tab("Questionnaire"), null);
    }
  });

  test("runs in a Sheet whose questionnaire tab exists but is empty", () => {
    const { f, g } = world();
    f.setTab("Questionnaire", [["", ""], ["", ""]]);
    assert.match(g.makePracticeData(), /^Made practice data: 12 made-up students/);
    assert.strictEqual(f.tab("Questionnaire").length, 13);
  });

  test("its write helper refuses on its own too, once the Sheet has data", () => {
    const { f, g } = world();
    g.makePracticeData();
    const cfg = g.readSettingsConfig_();
    assert.throws(() => g.writePracticeSheet_(cfg, [["x"]], "a", "b"), (err) => err.isStop && /only runs in a new, empty Sheet/.test(err.problem));
    assert.strictEqual(f.tab("Questionnaire").length, 13);
  });
});
