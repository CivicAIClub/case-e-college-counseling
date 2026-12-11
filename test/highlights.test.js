// Tests for Highlights.gs, the version 2 groundwork: sentence splitting,
// numbering, name redaction, the Gemini request (with no names in it), the
// model path and reading the answer back. Nothing here touches a network.
const test = require("node:test");
const assert = require("node:assert");
const { loadGs, plain } = require("./helpers/load");

const ctx = loadGs();

function configWith(changes = {}) {
  const rows = plain(ctx.settingsRows_());
  for (const row of rows) if (Object.prototype.hasOwnProperty.call(changes, row[0])) row[1] = changes[row[0]];
  return ctx.readConfig_(rows);
}

const ADA = {
  key: "S1001", studentId: "S1001", email: "ada.applewood@example.org",
  first: "Ada", middle: "Marie", last: "Applewood", preferred: "Addie", displayName: "Ada Applewood",
};

const COMMENTS = [
  {
    term: "Fall 2025 End of Term", course: "English 10", teacher: "Mr. Example",
    comment: "Ada Applewood has grown into a careful reader. She worked with Mr. Example and Dr. Lantern on the essay.\n\nAda's revision was the strongest in the class!",
  },
  {
    term: "Winter 2026 End of Term", course: "Algebra II", teacher: "Dr. Lantern",
    comment: "Addie scored 3.5 points above the class average, e.g. on logarithms. Adam, her lab partner, agrees. ADA asked \"Why?\" She kept going.",
  },
];

test.describe("splitting sentences", () => {
  test("doesn't split after titles, abbreviations, initials or inside decimals", () => {
    assert.deepStrictEqual(plain(ctx.splitSentences("She thanked Mr. Example and Dr. Lantern. Next, St. Albans won, i.e. the team did. A. Smith scored 3.5 points, etc. and more. Done.")), [
      "She thanked Mr. Example and Dr. Lantern.",
      "Next, St. Albans won, i.e. the team did.",
      "A. Smith scored 3.5 points, etc. and more.",
      "Done.",
    ]);
  });

  test("keeps closing quotes with their sentence and splits on ! and ?", () => {
    assert.deepStrictEqual(plain(ctx.splitSentences("She asked, \"Why not?\" Then she tried. Wow! It worked.")), [
      "She asked, \"Why not?\"", "Then she tried.", "Wow!", "It worked.",
    ]);
    assert.deepStrictEqual(plain(ctx.splitSentences("\"Wow!\" she said. Good.")), ["\"Wow!\" she said.", "Good."]);
  });

  test("a paragraph break always ends a sentence", () => {
    assert.deepStrictEqual(plain(ctx.splitSentences("No period here\n\nNext paragraph.")), ["No period here", "Next paragraph."]);
  });

  test("numbers every sentence of every comment as c<comment>.s<sentence>", () => {
    const numbered = plain(ctx.numberSentences(COMMENTS));
    assert.deepStrictEqual(numbered.map((n) => n.id), ["c1.s1", "c1.s2", "c1.s3", "c2.s1", "c2.s2", "c2.s3", "c2.s4"]);
    assert.deepStrictEqual(numbered[3], { id: "c2.s1", term: "Winter 2026 End of Term", course: "Algebra II", teacher: "Dr. Lantern", text: "Addie scored 3.5 points above the class average, e.g. on logarithms." });
  });
});

test.describe("redacting names", () => {
  test("replaces first, last, preferred and full names, and possessives, ignoring case", () => {
    assert.strictEqual(ctx.redactNames("Ada Marie Applewood met Ada. Applewood's essay; ADA's idea; addie laughed.", ADA),
      "the student met the student. the student's essay; the student's idea; the student laughed.");
  });

  test("leaves teachers' names and words that only contain a name", () => {
    assert.strictEqual(ctx.redactNames("Adam and Adalyn thanked Mr. Example and Dr. Lantern; Applewoods grow here.", ADA),
      "Adam and Adalyn thanked Mr. Example and Dr. Lantern; Applewoods grow here.");
  });

  test("handles apostrophes and two-word names", () => {
    const maeve = { first: "Maeve", middle: "", last: "O'Hollis", preferred: "" };
    assert.strictEqual(ctx.redactNames("O’Hollis and O'Hollis's notes", maeve), "the student and the student's notes");
    const theo = { first: "Theo", middle: "", last: "Van Linden", preferred: "" };
    assert.strictEqual(ctx.redactNames("Theo Van  Linden and Van Linden's work", theo), "the student and the student's work");
  });
});

test.describe("the Gemini request", () => {
  test("is shaped for generateContent, asks for JSON with no randomness, and lists every redacted sentence", () => {
    const req = plain(ctx.buildHighlightRequest(ADA, COMMENTS, configWith()));
    assert.deepStrictEqual(Object.keys(req), ["systemInstruction", "contents", "generationConfig"]);
    assert.deepStrictEqual(req.generationConfig, { temperature: 0, responseMimeType: "application/json" });
    assert.strictEqual(req.contents.length, 1);
    assert.strictEqual(req.contents[0].role, "user");
    assert.match(req.systemInstruction.parts[0].text, /six to eight sentences/);
    assert.match(req.systemInstruction.parts[0].text, /Answer only with JSON/);
    assert.match(req.systemInstruction.parts[0].text, /Never quote, rewrite/);
    const user = req.contents[0].parts[0].text;
    assert.ok(user.includes("c1.s1 (Fall 2025 End of Term; English 10): the student has grown into a careful reader."));
    assert.ok(user.includes("c2.s4 (Winter 2026 End of Term; Algebra II): She kept going."));
  });

  test("has no student name, email or ID anywhere in it", () => {
    const text = JSON.stringify(plain(ctx.buildHighlightRequest(ADA, COMMENTS, configWith()))).toLowerCase();
    for (const secret of ["ada ", "ada'", "\"ada", "applewood", "addie", "marie", "s1001", "example.org"]) {
      assert.ok(!text.includes(secret), `the request must not contain "${secret}"`);
    }
    assert.ok(text.includes("adam"), "words that only contain a name stay");
    assert.ok(text.includes("the student"));
  });
});

test.describe("the model path", () => {
  test("is built from the three Settings when none is blank", () => {
    const cfg = configWith({ "Cloud project ID": "practice-project", "Cloud region": "us-central1", "Gemini model": "practice-model" });
    assert.deepStrictEqual(plain(ctx.modelPath(cfg)), { path: "projects/practice-project/locations/us-central1/publishers/google/models/practice-model", reason: "" });
  });

  test("is null, with the reason, when any part is blank", () => {
    const m = plain(ctx.modelPath(configWith()));
    assert.strictEqual(m.path, null);
    assert.match(m.reason, /Cloud project ID and Gemini model are blank in Settings/);
    const one = plain(ctx.modelPath(configWith({ "Cloud project ID": "p" })));
    assert.match(one.reason, /^Gemini model is blank/);
  });
});

test.describe("reading the answer", () => {
  const numbered = ctx.numberSentences(COMMENTS);

  test("keeps known IDs once, lists unknown and duplicate ones, and keeps at most 8", () => {
    const many = [];
    for (const n of plain(numbered)) many.push({ id: n.id, why: "says a lot" });
    const answer = JSON.stringify([{ id: "c9.s9", why: "made up" }, { id: "c1.s1", why: "first" }, { id: "c1.s1", why: "again" }].concat(many).concat([{ id: "c1.s2" }]));
    const result = plain(ctx.readHighlightResponse(answer, numbered));
    assert.deepStrictEqual(result.unknown, ["c9.s9"]);
    assert.deepStrictEqual(result.duplicates, ["c1.s1", "c1.s1", "c1.s2"]);
    assert.strictEqual(result.picks.length, 7);
    assert.strictEqual(result.picks[0].why, "first");
    assert.strictEqual(result.error, "");
  });

  test("stops at 8 picks and lists the rest", () => {
    const comments = [{ term: "T", course: "C", teacher: "X", comment: "One. Two. Three. Four. Five. Six. Seven. Eight. Nine. Ten." }];
    const nums = ctx.numberSentences(comments);
    const answer = JSON.stringify({ picks: plain(nums).map((n) => ({ id: n.id })) });
    const result = plain(ctx.readHighlightResponse(answer, nums));
    assert.strictEqual(result.picks.length, 8);
    assert.deepStrictEqual(result.tooMany, ["c1.s9", "c1.s10"]);
  });

  test("returns the original, unredacted sentences exactly as written", () => {
    const result = plain(ctx.readHighlightResponse(JSON.stringify([{ id: "c1.s3" }, { id: "c2.s1" }]), numbered));
    assert.deepStrictEqual(result.picks.map((p) => p.text), ["Ada's revision was the strongest in the class!", "Addie scored 3.5 points above the class average, e.g. on logarithms."]);
    for (const pick of result.picks) {
      const source = COMMENTS.find((c) => c.course === pick.course && c.term === pick.term && c.teacher === pick.teacher);
      assert.ok(source.comment.includes(pick.text), "every pick is copied from its comment");
    }
  });

  test("an answer that isn't JSON picks nothing and says why", () => {
    const result = plain(ctx.readHighlightResponse("Here are my favorite sentences...", numbered));
    assert.deepStrictEqual(result.picks, []);
    assert.match(result.error, /wasn't JSON/);
  });

  test("standoutBlocks gives each sentence as written, then course, teacher and term", () => {
    const result = ctx.readHighlightResponse(JSON.stringify(["c2.s1"]), numbered);
    assert.deepStrictEqual(plain(ctx.standoutBlocks(result.picks)).map((b) => b.text), [
      "Addie scored 3.5 points above the class average, e.g. on logarithms.",
      "Algebra II · Dr. Lantern · Winter 2026 End of Term",
    ]);
  });
});
