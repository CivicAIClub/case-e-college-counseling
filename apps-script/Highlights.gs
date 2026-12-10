/**
 * Highlights.gs: groundwork for version 2. Pure functions, connected to nothing.
 *
 * In version 2 (later, and only after the school sets it up) the tool will ask
 * Gemini to pick each student's standout comments. The design keeps every
 * quote word for word by construction: the model never writes text that ends
 * up in a Doc. It only picks sentence IDs ("c3.s2"), and the tool copies those
 * sentences from the original comments.
 *
 * This version builds and tests those pieces with no network. AI highlights
 * stays Off, and nothing calls these functions outside the Node tests.
 *
 * Exactly what version 2 adds, and nothing more:
 *   1. The Vertex AI advanced service in appsscript.json.
 *   2. One call to VertexAI.Endpoints.generateContent(request, modelPath) in a
 *      new file, using buildHighlightRequest() and modelPath() from this file,
 *      with readHighlightResponse() and standoutBlocks() turning the answer
 *      into the Standout comments section.
 *   3. The school's own Google Cloud project in Settings (Cloud project ID,
 *      Cloud region, Gemini model), set by the school's tech office.
 *   4. The safety test updated to allow that one new file, and only it.
 *   5. Mr. Gibbs's and the tech office's sign-off first, before any of the above.
 *
 * Before anything is sent, student names are replaced with "the student"
 * (redactNames), and no name, email or ID is ever part of the request.
 */

var HIGHLIGHTS_MAX_PICKS = 8;

// Words that end with a period without ending a sentence.
var SENTENCE_ABBREVIATIONS = ["mr", "mrs", "ms", "dr", "st", "e.g", "i.e", "etc"];

/**
 * True when the punctuation found at "at" really ends a sentence: not after a
 * title like Mr. or Dr., not after e.g., i.e. or etc., not after an initial
 * ("A. Smith"), and not when the next word starts with a lowercase letter.
 * Decimals ("3.5") never get here because there's no space after the period.
 */
function endsSentenceAt_(text, at, punctuation, end) {
  if (punctuation.charAt(0) === "." && punctuation.replace(/["'\u201d\u2019)\]]+$/, "") === ".") {
    var before = /(\S+)$/.exec(text.slice(0, at));
    var word = before ? before[1].replace(/^["'\u201c\u2018(\[]+/, "") : "";
    if (SENTENCE_ABBREVIATIONS.indexOf(word.toLowerCase()) >= 0) return false;
    if (/^[A-Z]$/.test(word)) return false;
  }
  var next = text.slice(end).replace(/^\s+/, "").charAt(0);
  if (next && /[a-z]/.test(next)) return false;
  return true;
}

/**
 * Splits a comment into its sentences, in order, exactly as written (runs of
 * spaces inside a sentence become one space). Paragraph breaks always end a
 * sentence.
 */
function splitSentences(comment) {
  var paragraphs = String(comment || "").split(/\n\s*\n/);
  var out = [];
  for (var p = 0; p < paragraphs.length; p++) {
    var text = paragraphs[p].replace(/\s+/g, " ").replace(/^ | $/g, "");
    if (!text) continue;
    var start = 0;
    var re = /[.!?]+["'\u201d\u2019)\]]*(?=\s)/g;
    var m;
    while ((m = re.exec(text)) !== null) {
      var end = m.index + m[0].length;
      if (!endsSentenceAt_(text, m.index, m[0], end)) continue;
      var sentence = text.slice(start, end).replace(/^ | $/g, "");
      if (sentence) out.push(sentence);
      start = end;
    }
    var rest = text.slice(start).replace(/^ | $/g, "");
    if (rest) out.push(rest);
  }
  return out;
}

/**
 * Gives each sentence of each kept comment an ID like "c3.s2" (comment 3,
 * sentence 2), with its term, course and teacher.
 */
function numberSentences(comments) {
  var out = [];
  for (var c = 0; c < comments.length; c++) {
    var sentences = splitSentences(comments[c].comment);
    for (var s = 0; s < sentences.length; s++) {
      out.push({
        id: "c" + (c + 1) + ".s" + (s + 1),
        term: comments[c].term,
        course: comments[c].course,
        teacher: comments[c].teacher,
        text: sentences[s]
      });
    }
  }
  return out;
}

/**
 * Escapes text so it can sit inside a regular expression.
 */
function escapeRegExp_(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Replaces the student's names (full names first, then first, last and
 * preferred names) with "the student", and possessives ("Ada's") with
 * "the student's". Whole words only and ignoring case, so "Adam" is not
 * "Ada". Teachers' names stay.
 */
function redactNames(text, student) {
  var candidates = [
    [student.first, student.middle, student.last].join(" "),
    [student.first, student.last].join(" "),
    [student.preferred, student.last].join(" "),
    [student.preferred, student.middle, student.last].join(" "),
    student.first, student.last, student.preferred
  ];
  var names = [];
  for (var i = 0; i < candidates.length; i++) {
    var n = String(candidates[i] || "").replace(/\s+/g, " ").replace(/^ | $/g, "");
    if (!n || names.indexOf(n) >= 0) continue;
    names.push(n);
  }
  names.sort(function (a, b) { return b.length - a.length; });
  var out = String(text || "");
  var letter = "A-Za-z0-9\\u00c0-\\u024f";
  for (var j = 0; j < names.length; j++) {
    var pattern = escapeRegExp_(names[j]).replace(/ /g, "\\s+").replace(/['\u2019]/g, "['\\u2019]");
    var re = new RegExp("(^|[^" + letter + "])(" + pattern + ")(['\\u2019]s)?(?![" + letter + "])", "gi");
    out = out.replace(re, function (all, before, name, possessive) {
      return before + (possessive ? "the student's" : "the student");
    });
  }
  return out;
}

/**
 * The request body for Gemini's generateContent: a system instruction, one
 * user part listing every numbered, redacted sentence with its term and
 * course, and a generation config asking for JSON with no randomness.
 * No student name, email or ID appears anywhere in it. comments are the kept
 * comments (as Profile.gs's keepComments_ returns them); cfg is the Settings
 * object, accepted so version 2 can pass it straight through.
 */
function buildHighlightRequest(student, comments, cfg) {
  var numbered = numberSentences(comments);
  var lines = [];
  for (var i = 0; i < numbered.length; i++) {
    lines.push(numbered[i].id + " (" + numbered[i].term + "; " + numbered[i].course + "): " + redactNames(numbered[i].text, student));
  }
  var system =
    "You help a college counselor who writes every recommendation letter themselves. " +
    "From the numbered sentences of a student's teacher comments, pick the six to eight sentences that say the most about the student as a learner and as a person. " +
    "Answer only with JSON: a list of objects like {\"id\": \"c3.s2\", \"why\": \"a few words\"}, using only IDs from the list. " +
    "Never quote, rewrite, summarize or add text; the counselor's tool copies the sentences you pick, word for word.";
  var user = "Numbered sentences from one student's teacher comments (ID, then term and course, then the sentence):\n" + lines.join("\n");
  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: [{ text: user }] }],
    generationConfig: { temperature: 0, responseMimeType: "application/json" }
  };
}

/**
 * The model's path in the school's own Cloud project:
 * "projects/<Cloud project ID>/locations/<Cloud region>/publishers/google/models/<Gemini model>".
 * Returns { path, reason }: path is null, with the reason, when any part is blank.
 */
function modelPath(cfg) {
  var missing = [];
  if (!cfg.cloudProjectId) missing.push("Cloud project ID");
  if (!cfg.cloudRegion) missing.push("Cloud region");
  if (!cfg.geminiModel) missing.push("Gemini model");
  if (missing.length) {
    return { path: null, reason: joinAnd_(missing) + (missing.length > 1 ? " are" : " is") + " blank in Settings. The school's tech office sets them." };
  }
  return { path: "projects/" + cfg.cloudProjectId + "/locations/" + cfg.cloudRegion + "/publishers/google/models/" + cfg.geminiModel, reason: "" };
}

/**
 * Reads the model's answer. Keeps IDs that exist, drops duplicates and
 * unknown IDs (listed), keeps at most 8, and returns the ORIGINAL, unredacted
 * sentences with their term, course and teacher, so every quote is exactly
 * what the teacher wrote.
 * Returns { picks, unknown, duplicates, tooMany, error }.
 */
function readHighlightResponse(text, numbered) {
  var result = { picks: [], unknown: [], duplicates: [], tooMany: [], error: "" };
  var data;
  try {
    data = JSON.parse(String(text));
  } catch (err) {
    result.error = "The answer wasn't JSON, so no standout comments were picked.";
    return result;
  }
  var list = null;
  if (Array.isArray(data)) {
    list = data;
  } else if (data && typeof data === "object") {
    for (var key in data) {
      if (data.hasOwnProperty(key) && Array.isArray(data[key])) { list = data[key]; break; }
    }
  }
  if (!list) {
    result.error = "The answer wasn't a list of picks, so no standout comments were picked.";
    return result;
  }
  var byId = {};
  for (var n = 0; n < numbered.length; n++) byId[numbered[n].id] = numbered[n];
  var seen = {};
  for (var i = 0; i < list.length; i++) {
    var item = list[i];
    var id = typeof item === "string" ? item : (item && item.id !== undefined && item.id !== null ? String(item.id) : "");
    id = id.replace(/^\s+|\s+$/g, "");
    if (!byId.hasOwnProperty(id)) { result.unknown.push(id); continue; }
    if (seen[id]) { result.duplicates.push(id); continue; }
    seen[id] = true;
    if (result.picks.length >= HIGHLIGHTS_MAX_PICKS) { result.tooMany.push(id); continue; }
    var sentence = byId[id];
    result.picks.push({
      id: id,
      why: item && typeof item === "object" && item.why ? String(item.why) : "",
      text: sentence.text,
      term: sentence.term,
      course: sentence.course,
      teacher: sentence.teacher
    });
  }
  return result;
}

/**
 * The outline blocks version 2 would put under Standout comments: each
 * sentence exactly as written, then "<course> · <teacher> · <term>".
 */
function standoutBlocks(picks) {
  var blocks = [];
  for (var i = 0; i < picks.length; i++) {
    blocks.push(block_("text", picks[i].text));
    blocks.push(block_("text", [picks[i].course, picks[i].teacher, picks[i].term].join(" \u00b7 ")));
  }
  return blocks;
}
