// Tests for Profile.gs: which comments are kept, the outline of a profile Doc,
// the fingerprint input and planRebuild. All students and comments are made up.
const test = require("node:test");
const assert = require("node:assert");
const { loadGs, plain } = require("./helpers/load");

const ctx = loadGs();

function configWith(changes = {}) {
  const rows = plain(ctx.settingsRows_());
  for (const row of rows) if (Object.prototype.hasOwnProperty.call(changes, row[0])) row[1] = changes[row[0]];
  return ctx.readConfig_(rows);
}

function readOne(headers, row, cfg = configWith()) {
  return ctx.readStudents_([headers, row], cfg).students[0];
}

const HEADERS = ["Student ID", "First name", "Last name", "Grad year", "Counselor", "2. Place of birth:", "15. What do you plan to do this upcoming summer?"];

function ada(changes = {}) {
  const row = ["S1001", "Ada", "Applewood", "2028", "Mr. Example", "Hartford, Connecticut", "- Lifeguarding\n\n- Reading"];
  if (changes.summer !== undefined) row[6] = changes.summer;
  return readOne(HEADERS, row);
}

function comment(term, course, teacher, text) {
  return { term, course, teacher, comment: text };
}

function pdf(name, comments, extra = {}) {
  return Object.assign({ name, link: "link-" + name, lastUpdated: "1000", layout: "recognized", comments, text: "" }, extra);
}

const FALL = "Fall 2025 End of Term";
const WINTER = "Winter 2026 End of Term";
const WINTER_MID = "Winter 2026 Midterm";

function texts(blocks) {
  return blocks.map((b) => b.text);
}

test.describe("keeping comments", () => {
  test("midterm comments are left out by default and included when Settings says Yes", () => {
    const pdfs = [pdf("a.pdf", [comment(WINTER_MID, "English 10", "Ms. Quarry", "Off to a steady start."), comment(WINTER, "English 10", "Ms. Quarry", "Ada writes well.")])];
    const off = plain(ctx.keepComments_(pdfs, configWith(), ada()));
    assert.deepStrictEqual(off.comments.map((c) => c.term), [WINTER]);
    assert.strictEqual(off.midtermsLeftOut, true);
    const on = plain(ctx.keepComments_(pdfs, configWith({ "Include midterm comments": "Yes" }), ada()));
    assert.deepStrictEqual(on.comments.map((c) => c.term), [WINTER_MID, WINTER]);
    assert.strictEqual(on.midtermsLeftOut, false);
  });

  test("the same comment from two PDFs is shown once", () => {
    const same = [comment(FALL, "English 10", "Ms. Quarry", "Ada writes well.")];
    const kept = plain(ctx.keepComments_([pdf("a.pdf", same), pdf("a (1).pdf", same)], configWith(), ada()));
    assert.strictEqual(kept.comments.length, 1);
    assert.deepStrictEqual(kept.problems, []);
  });

  test("two different comments for the same term, course and teacher are both shown, with a problem", () => {
    const pdfs = [pdf("a.pdf", [comment(FALL, "English 10", "Ms. Quarry", "First version.")]), pdf("b.pdf", [comment(FALL, "English 10", "Ms. Quarry", "Second version.")])];
    const kept = plain(ctx.keepComments_(pdfs, configWith(), ada()));
    assert.strictEqual(kept.comments.length, 2);
    assert.strictEqual(kept.problems.length, 1);
    assert.strictEqual(kept.problems[0].problem, "Two different comments for English 10, Fall 2025 End of Term: both shown.");
    assert.strictEqual(kept.problems[0].where, "Ada Applewood");
  });
});

test.describe("the outline", () => {
  test("reads top to bottom: title, class and counselor, marker, answers, comments newest first, standout comments", () => {
    const pdfs = [
      pdf("fall.pdf", [comment(FALL, "English 10", "Ms. Quarry", "Fall comment.\n\nSecond paragraph.")]),
      pdf("winter.pdf", [comment(WINTER, "English 10", "Ms. Quarry", "Winter comment."), comment(WINTER, "Biology", "Ms. Tamarind", "Lab comment.")]),
      pdf("winter-mid.pdf", [comment(WINTER_MID, "English 10", "Ms. Quarry", "Midterm comment.")]),
    ];
    const cfg = configWith();
    const out = plain(ctx.buildOutline(ada(), pdfs, cfg));
    assert.deepStrictEqual(out.blocks.map((b) => [b.type, b.text]), [
      ["title", "Ada Applewood"],
      ["text", "Class of 2028 · Counselor: Mr. Example"],
      ["marker", ""],
      ["h1", "Questionnaire answers"],
      ["bold", "2. Place of birth:"],
      ["text", "Hartford, Connecticut"],
      ["bold", "15. What do you plan to do this upcoming summer?"],
      ["text", "- Lifeguarding"],
      ["text", "- Reading"],
      ["h1", "Teacher comments (end of term)"],
      ["h2", WINTER],
      ["h3", "English 10 · Ms. Quarry"],
      ["text", "Winter comment."],
      ["h3", "Biology · Ms. Tamarind"],
      ["text", "Lab comment."],
      ["h2", FALL],
      ["h3", "English 10 · Ms. Quarry"],
      ["text", "Fall comment."],
      ["text", "Second paragraph."],
      ["text", "From:"],
      ["text", "fall.pdf"],
      ["text", "winter-mid.pdf"],
      ["text", "winter.pdf"],
      ["text", "Midterm comments are left out. To include them, set Include midterm comments to Yes in Settings."],
      ["h1", "Standout comments"],
      ["text", "Not picked yet."],
      ["text", "To have Gemini suggest them, open Gemini in this Doc's side panel and paste:"],
      ["text", cfg.geminiPrompt],
      ["text", "Check every quote against the teacher comments above before you use it."],
    ]);
    assert.deepStrictEqual(out.blocks.filter((b) => b.link).map((b) => b.link), ["link-fall.pdf", "link-winter-mid.pdf", "link-winter.pdf"]);
    assert.deepStrictEqual(out.problems, []);
  });

  test("with midterms included the heading says Teacher comments and the midterm shows under its own term", () => {
    const pdfs = [pdf("w.pdf", [comment(WINTER, "English 10", "Ms. Quarry", "End."), comment(WINTER_MID, "English 10", "Ms. Quarry", "Mid.")])];
    const out = plain(ctx.buildOutline(ada(), pdfs, configWith({ "Include midterm comments": "yes" })));
    const t = texts(out.blocks);
    assert.ok(t.includes("Teacher comments"));
    assert.ok(t.indexOf(WINTER) < t.indexOf(WINTER_MID));
    assert.ok(!t.some((x) => x.startsWith("Midterm comments are left out")));
  });

  test("no PDFs: says so and lists a Check problem", () => {
    const out = plain(ctx.buildOutline(ada(), [], configWith()));
    const t = texts(out.blocks);
    assert.ok(t.includes("No report card PDFs for this student in the PDF folder yet."));
    assert.ok(!t.includes("From:"));
    assert.strictEqual(out.problems[0].severity, "Check");
  });

  test("blank answers: \"(no answer)\" for one, \"No answers yet.\" for all", () => {
    const some = plain(ctx.buildOutline(ada({ summer: "" }), [], configWith()));
    assert.ok(texts(some.blocks).includes("(no answer)"));
    const none = readOne(HEADERS, ["S1009", "Iris", "Hazelbrook", "2028", "Mr. Example", "", ""]);
    const all = plain(ctx.buildOutline(none, [], configWith()));
    const t = texts(all.blocks);
    assert.strictEqual(t[t.indexOf("Questionnaire answers") + 1], "No answers yet.");
    assert.ok(!t.includes("2. Place of birth:"));
  });

  test("an unrecognized layout is shown as read, blank lines collapsed", () => {
    const other = pdf("progress.pdf", null, { layout: "not recognized", text: "Report for Felix\n\n\nENGLISH 10 / Ms. Quarry\n  Felix reads well.  " });
    const t = texts(plain(ctx.buildOutline(ada(), [other], configWith())).blocks);
    const at = t.indexOf("progress.pdf (shown as read; the layout wasn't recognized)");
    assert.ok(at > 0);
    assert.deepStrictEqual(t.slice(at + 1, at + 4), ["Report for Felix", "ENGLISH 10 / Ms. Quarry", "Felix reads well."]);
  });

  test("an empty PDF is named in the profile and listed under From:", () => {
    const empty = pdf("scan.pdf", null, { layout: "empty" });
    const t = texts(plain(ctx.buildOutline(ada(), [empty], configWith())).blocks);
    assert.ok(t.includes("scan.pdf: no text could be read from this PDF. It may be a scan; open it and check."));
    assert.ok(t.includes("From:") && t.includes("scan.pdf"));
  });

  test("the title shows a preferred name that differs from the first name, and the Doc name is Last, First: Profile", () => {
    const s = readOne(["Student ID", "Full name"], ["S1", "Ada Marie Applewood (Addie)"]);
    assert.strictEqual(plain(ctx.buildOutline(s, [], configWith())).blocks[0].text, "Ada Applewood (Addie)");
    assert.strictEqual(ctx.profileDocName_(s), "Applewood, Ada: Profile");
  });

  test("the outline JSON is identical on two runs", () => {
    const pdfs = [pdf("b.pdf", [comment(FALL, "English 10", "Ms. Quarry", "One.")]), pdf("a.pdf", [comment(WINTER, "Biology", "Ms. Tamarind", "Two.")])];
    const one = JSON.stringify(plain(ctx.buildOutline(ada(), pdfs, configWith())));
    const two = JSON.stringify(plain(ctx.buildOutline(ada(), pdfs.slice().reverse(), configWith())));
    assert.strictEqual(one, two);
  });
});

test.describe("the fingerprint input", () => {
  const pdfs = [{ link: "b", lastUpdated: "2000", name: "b.pdf" }, { link: "a", lastUpdated: "1000", name: "a.pdf" }];

  test("is the same for the same inputs, in any PDF order", () => {
    const cfg = configWith();
    assert.strictEqual(ctx.fingerprintInput(ada(), pdfs, cfg), ctx.fingerprintInput(ada(), pdfs.slice().reverse(), cfg));
  });

  test("changes when an answer, a PDF's last-updated time or a Doc setting changes", () => {
    const cfg = configWith();
    const base = ctx.fingerprintInput(ada(), pdfs, cfg);
    assert.notStrictEqual(ctx.fingerprintInput(ada({ summer: "Something else" }), pdfs, cfg), base);
    assert.notStrictEqual(ctx.fingerprintInput(ada(), [pdfs[0], { link: "a", lastUpdated: "1001", name: "a.pdf" }], cfg), base);
    assert.notStrictEqual(ctx.fingerprintInput(ada(), pdfs.slice(0, 1), cfg), base);
    assert.notStrictEqual(ctx.fingerprintInput(ada(), pdfs, configWith({ "Include midterm comments": "Yes" })), base);
    assert.notStrictEqual(ctx.fingerprintInput(ada(), pdfs, configWith({ "Midterm words": "midterm" })), base);
    assert.notStrictEqual(ctx.fingerprintInput(ada(), pdfs, configWith({ "Gemini prompt": "Something else." })), base);
    assert.notStrictEqual(ctx.fingerprintInput(ada(), pdfs, configWith({ "Column: Counselor": "advisor" })), base);
  });

  test("doesn't change for settings that don't change the Doc", () => {
    const base = ctx.fingerprintInput(ada(), pdfs, configWith());
    assert.strictEqual(ctx.fingerprintInput(ada(), pdfs, configWith({ "Stop after (seconds)": "100", "Cloud project ID": "x", "New folder names": "First Last", "Only build for counselor": "" })), base);
  });

  test("has nothing that depends on the clock", () => {
    const text = ctx.fingerprintInput(ada(), pdfs, configWith());
    assert.ok(!/\d{4}-\d{2}-\d{2}T/.test(text));
  });
});

test.describe("planRebuild", () => {
  const P = (heading, text) => ({ type: "PARAGRAPH", heading, text });
  const marker = P("NORMAL", "Built by the Student Profile Builder on December 10, 2026. Everything above My notes is rebuilt each time you run it; write your own notes under My notes.");

  test("one My notes heading with the marker above: remove everything above it", () => {
    const plan = plain(ctx.planRebuild([P("TITLE", "Ada Applewood"), marker, P("HEADING1", "Questionnaire answers"), P("HEADING1", "  my NOTES "), P("NORMAL", "my own note")]));
    assert.deepStrictEqual(plan, { ok: true, removeCount: 3 });
  });

  test("no My notes heading", () => {
    assert.deepStrictEqual(plain(ctx.planRebuild([P("TITLE", "Ada"), marker, P("NORMAL", "My notes")])), { ok: false, reason: "no-my-notes" });
  });

  test("two My notes headings", () => {
    assert.deepStrictEqual(plain(ctx.planRebuild([marker, P("HEADING1", "My notes"), P("HEADING1", "My Notes")])), { ok: false, reason: "several-my-notes" });
  });

  test("a Heading 2 called My notes doesn't count", () => {
    assert.deepStrictEqual(plain(ctx.planRebuild([marker, P("HEADING2", "My notes")])), { ok: false, reason: "no-my-notes" });
  });

  test("no marker above My notes", () => {
    assert.deepStrictEqual(plain(ctx.planRebuild([P("TITLE", "Ada"), P("HEADING1", "My notes"), marker])), { ok: false, reason: "no-marker" });
  });

  test("the refusal problems say what to do", () => {
    const s = ada();
    assert.strictEqual(plain(ctx.rebuildRefusal_(s, "no-my-notes")).problem, "Ada Applewood: the profile has no My notes heading, so it wasn't updated.");
    assert.strictEqual(plain(ctx.rebuildRefusal_(s, "no-my-notes")).todo, "Add a Heading 1 called My notes, or delete the Doc to have it rebuilt.");
    assert.match(plain(ctx.rebuildRefusal_(s, "several-my-notes")).problem, /more than one My notes heading/);
    assert.match(plain(ctx.rebuildRefusal_(s, "no-marker")).problem, /line above My notes is missing/);
  });
});
