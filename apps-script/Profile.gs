/**
 * Profile.gs
 *
 * What this file does: it decides what goes in a student's profile Doc, as a
 * plain outline (a list of blocks { type, text, link }), without touching any
 * Google service. Code.gs then draws that outline into the Doc. It also:
 *   - keeps the right teacher comments (midterms left out unless Settings says
 *     to include them, exact duplicates shown once),
 *   - makes the fingerprint input: stable JSON of everything the Doc is built
 *     from, so a rerun can skip students whose inputs haven't changed,
 *   - plans a rebuild (planRebuild): what may be removed from an existing Doc
 *     so the counselor's "My notes" section is never touched.
 *
 * Block types: "title", "h1", "h2", "h3" (headings), "bold" (a question),
 * "text" (a normal paragraph, with an optional link) and "marker" (the
 * "Built by the Student Profile Builder on <date>" line; Code.gs adds the
 * date when it draws, so the outline itself never depends on the clock).
 *
 * Text is copied exactly: nothing here drafts, summarizes, shortens or
 * rewrites what students or teachers wrote.
 */

var PROFILE_MARKER_PREFIX = "Built by the Student Profile Builder";
var MY_NOTES_HEADING = "My notes";

/**
 * The marker line drawn at the top of every profile. The date is added when
 * the Doc is drawn.
 */
function markerText_(dateText) {
  return PROFILE_MARKER_PREFIX + " on " + dateText + ". Everything above My notes is rebuilt each time you run it; write your own notes under My notes.";
}

/**
 * The profile Doc's name: "<Last>, <First>: Profile".
 */
function profileDocName_(student) {
  return (student.last ? student.last + ", " : "") + student.first + ": Profile";
}

/**
 * True when a term label contains one of the Midterm words from Settings.
 */
function isMidtermTerm_(term, midtermWords) {
  var label = cleanText_(term);
  for (var i = 0; i < (midtermWords || []).length; i++) {
    if (midtermWords[i] && label.indexOf(midtermWords[i]) >= 0) return true;
  }
  return false;
}

/**
 * A student's PDFs in a fixed order (by name, then link), so the profile reads
 * the same on every run.
 */
function sortPdfResults_(pdfs) {
  var list = (pdfs || []).slice();
  list.sort(function (a, b) {
    if (a.name !== b.name) return a.name < b.name ? -1 : 1;
    if (a.link !== b.link) return a.link < b.link ? -1 : 1;
    return 0;
  });
  return list;
}

/**
 * Picks the comments that go in the profile from every recognized PDF:
 * midterm comments are left out unless Include midterm comments is Yes, and
 * the same { term, course, teacher, comment } found twice (a PDF downloaded
 * twice) is shown once. Two different comments for the same term, course and
 * teacher are both kept, with a Check problem.
 * Returns { comments, problems, midtermsLeftOut }.
 */
function keepComments_(pdfs, cfg, student) {
  var kept = [];
  var seen = {};
  var perGroup = {};
  var problems = [];
  var midtermsLeftOut = false;
  var sorted = sortPdfResults_(pdfs);
  for (var p = 0; p < sorted.length; p++) {
    if (sorted[p].layout !== "recognized") continue;
    var items = sorted[p].comments || [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!cfg.includeMidterms && isMidtermTerm_(item.term, cfg.midtermWords)) {
        midtermsLeftOut = true;
        continue;
      }
      var id = [item.term, item.course, item.teacher, item.comment].join("\u0001");
      if (seen[id]) continue;
      seen[id] = true;
      var group = [item.term, item.course, item.teacher].join("\u0001");
      perGroup[group] = (perGroup[group] || 0) + 1;
      if (perGroup[group] === 2) {
        problems.push(makeProblem_("Check", student ? student.displayName : "",
          "Two different comments for " + item.course + ", " + item.term + ": both shown.",
          "Both are in the profile. Check the PDFs if one of them looks like a mistake."));
      }
      kept.push({ term: item.term, course: item.course, teacher: item.teacher, comment: item.comment });
    }
  }
  return { comments: kept, problems: problems, midtermsLeftOut: midtermsLeftOut };
}

/**
 * Groups comments by term, newest term first (labels termOrder can't read go
 * last, in the order found), and by course and teacher inside each term, in
 * the order found.
 */
function groupCommentsByTerm_(comments) {
  var terms = [];
  var byTerm = {};
  for (var i = 0; i < comments.length; i++) {
    var c = comments[i];
    if (!byTerm.hasOwnProperty(c.term)) {
      byTerm[c.term] = { term: c.term, order: termOrder(c.term), found: terms.length, courses: [], byCourse: {} };
      terms.push(byTerm[c.term]);
    }
    var t = byTerm[c.term];
    var courseKey = c.course + "\u0001" + c.teacher;
    if (!t.byCourse.hasOwnProperty(courseKey)) {
      t.byCourse[courseKey] = { course: c.course, teacher: c.teacher, comments: [] };
      t.courses.push(t.byCourse[courseKey]);
    }
    t.byCourse[courseKey].comments.push(c.comment);
  }
  terms.sort(function (a, b) {
    var aKnown = a.order !== null;
    var bKnown = b.order !== null;
    if (aKnown && bKnown && a.order !== b.order) return b.order - a.order;
    if (aKnown !== bKnown) return aKnown ? -1 : 1;
    return a.found - b.found;
  });
  var out = [];
  for (var j = 0; j < terms.length; j++) out.push({ term: terms[j].term, courses: terms[j].courses });
  return out;
}

/**
 * An answer's lines, each its own paragraph; blank lines are dropped and
 * nothing else changes.
 */
function answerParagraphs_(answer) {
  var lines = String(answer).split(/\r\n|\r|\n/);
  var out = [];
  for (var i = 0; i < lines.length; i++) {
    var line = lines[i].replace(/\s+$/, "");
    if (line.replace(/^\s+/, "")) out.push(line);
  }
  return out;
}

/**
 * A block of the outline. Every block has the same three fields so the outline
 * JSON is the same shape every time.
 */
function block_(type, text, link) {
  return { type: type, text: text === undefined ? "" : String(text), link: link || "" };
}

/**
 * Builds the profile outline for one student, top to bottom:
 *   title (First Last, preferred name in parentheses when it differs),
 *   "Class of 2028 · Counselor: <name>" (only the parts that exist),
 *   the marker line,
 *   Questionnaire answers,
 *   Teacher comments (end of term), newest term first,
 *   Standout comments (not picked yet, with the Gemini prompt to paste).
 * "My notes" is not part of the outline: Code.gs writes it only when it
 * creates the Doc, and never touches it after that.
 *
 * pdfs: this student's PDFs, each { name, link, layout, comments, text } where
 * layout is "recognized", "not recognized" or "empty".
 * Returns { blocks, problems }.
 */
function buildOutline(student, pdfs, cfg) {
  var blocks = [];
  var problems = [];
  blocks.push(block_("title", studentTitle_(student)));
  var parts = [];
  if (student.gradYear) parts.push(/^class of/i.test(student.gradYear) ? student.gradYear : "Class of " + student.gradYear);
  if (student.counselor) parts.push("Counselor: " + student.counselor);
  if (parts.length) blocks.push(block_("text", parts.join(" · ")));
  blocks.push(block_("marker", ""));

  // Questionnaire answers, by section, exactly as written.
  blocks.push(block_("h1", "Questionnaire answers"));
  if (!student.hasAnswers) {
    blocks.push(block_("text", "No answers yet."));
  } else {
    var showSections = false;
    for (var s = 0; s < student.sections.length; s++) {
      if (student.sections[s].name !== "Answers") showSections = true;
    }
    for (var t = 0; t < student.sections.length; t++) {
      var section = student.sections[t];
      if (showSections) blocks.push(block_("h2", section.name));
      for (var q = 0; q < section.questions.length; q++) {
        blocks.push(block_("bold", section.questions[q].question));
        var lines = answerParagraphs_(section.questions[q].answer);
        if (!lines.length) blocks.push(block_("text", "(no answer)"));
        for (var l = 0; l < lines.length; l++) blocks.push(block_("text", lines[l]));
      }
    }
  }

  // Teacher comments, newest term first.
  blocks.push(block_("h1", cfg.includeMidterms ? "Teacher comments" : "Teacher comments (end of term)"));
  var sorted = sortPdfResults_(pdfs);
  if (!sorted.length) {
    blocks.push(block_("text", "No report card PDFs for this student in the PDF folder yet."));
    problems.push(makeProblem_("Check", student.displayName,
      "No report card PDFs for " + student.displayName + " in the PDF folder yet.",
      "Download their end-of-term report cards from Sundial into the PDF folder, then run Build profiles again."));
  } else {
    var kept = keepComments_(sorted, cfg, student);
    for (var k = 0; k < kept.problems.length; k++) problems.push(kept.problems[k]);
    var shown = 0;
    var groups = groupCommentsByTerm_(kept.comments);
    for (var g = 0; g < groups.length; g++) {
      blocks.push(block_("h2", groups[g].term || "Term not given"));
      for (var c = 0; c < groups[g].courses.length; c++) {
        var course = groups[g].courses[c];
        blocks.push(block_("h3", course.teacher ? course.course + " · " + course.teacher : course.course));
        for (var m = 0; m < course.comments.length; m++) {
          var paragraphs = course.comments[m].split("\n\n");
          for (var pp = 0; pp < paragraphs.length; pp++) {
            if (paragraphs[pp]) blocks.push(block_("text", paragraphs[pp]));
          }
          shown++;
        }
      }
    }
    for (var u = 0; u < sorted.length; u++) {
      if (sorted[u].layout !== "not recognized") continue;
      blocks.push(block_("h2", sorted[u].name + " (shown as read; the layout wasn't recognized)"));
      var raw = String(sorted[u].text || "").split(/\r\n|\r|\n|\u000b/);
      for (var r = 0; r < raw.length; r++) {
        var line = raw[r].replace(/^\s+|\s+$/g, "");
        if (line) blocks.push(block_("text", line));
      }
      shown++;
    }
    for (var e = 0; e < sorted.length; e++) {
      if (sorted[e].layout !== "empty") continue;
      blocks.push(block_("text", sorted[e].name + ": no text could be read from this PDF. It may be a scan; open it and check."));
      shown++;
    }
    if (!shown) {
      blocks.push(block_("text", cfg.includeMidterms ? "No teacher comments were found in these PDFs." : "No end-of-term teacher comments were found in these PDFs."));
    }
    // "From:" is bold so the list of sources stands apart from the last comment.
    blocks.push(block_("bold", "From:"));
    for (var f = 0; f < sorted.length; f++) blocks.push(block_("text", sorted[f].name, sorted[f].link));
    if (kept.midtermsLeftOut) {
      blocks.push(block_("text", "Midterm comments are left out. To include them, set Include midterm comments to Yes in Settings."));
    }
  }

  // Standout comments: picked by the counselor (with Gemini in the Doc's side
  // panel, if they like). Version 2 may suggest them; this version never does.
  blocks.push(block_("h1", "Standout comments"));
  blocks.push(block_("text", "Not picked yet."));
  blocks.push(block_("text", "To have Gemini suggest them, open Gemini in this Doc's side panel and paste:"));
  blocks.push(block_("text", cfg.geminiPrompt));
  blocks.push(block_("text", "Check every quote against the teacher comments above before you use it."));
  return { blocks: blocks, problems: problems };
}

/**
 * The fingerprint input: stable JSON of everything a student's Doc is built
 * from. Code.gs hashes it with SHA-256. If it hasn't changed since the last
 * build (and the Doc still exists), the student is "unchanged" and their Doc
 * isn't opened, which keeps a rerun on 130 students fast.
 * It holds BUILD_VERSION, the student as parsed, their PDFs as
 * (link, last updated, name) sorted by link, and the settings that change the
 * Doc. Nothing in it depends on the clock or on other students.
 * pdfs: [{ link, lastUpdated, name }].
 */
function fingerprintInput(student, pdfs, cfg) {
  var sections = [];
  for (var s = 0; s < student.sections.length; s++) {
    var questions = [];
    for (var q = 0; q < student.sections[s].questions.length; q++) {
      questions.push([student.sections[s].questions[q].question, student.sections[s].questions[q].answer]);
    }
    sections.push([student.sections[s].name, questions]);
  }
  var pdfList = [];
  for (var p = 0; p < (pdfs || []).length; p++) {
    pdfList.push([String(pdfs[p].link), String(pdfs[p].lastUpdated), String(pdfs[p].name)]);
  }
  pdfList.sort(function (a, b) {
    if (a[0] !== b[0]) return a[0] < b[0] ? -1 : 1;
    if (a[1] !== b[1]) return a[1] < b[1] ? -1 : 1;
    return 0;
  });
  var c = cfg.columns;
  return JSON.stringify({
    buildVersion: BUILD_VERSION,
    student: {
      key: student.key,
      first: student.first,
      middle: student.middle,
      last: student.last,
      preferred: student.preferred,
      gradYear: student.gradYear,
      counselor: student.counselor,
      hasAnswers: student.hasAnswers,
      sections: sections
    },
    pdfs: pdfList,
    settings: {
      includeMidterms: cfg.includeMidterms,
      midtermWords: cfg.midtermWords,
      geminiPrompt: cfg.geminiPrompt,
      columns: [c.studentId, c.email, c.firstName, c.lastName, c.name, c.preferredName, c.gradYear, c.counselor],
      skipColumns: cfg.skipColumns,
      leaveOut: cfg.leaveOut,
      sectionSeparator: cfg.sectionSeparator
    }
  });
}

/**
 * True when a paragraph's text starts with the marker line.
 */
function isMarkerText_(text) {
  return String(text || "").replace(/^\s+/, "").indexOf(PROFILE_MARKER_PREFIX) === 0;
}

/**
 * Decides whether an existing profile Doc can be rebuilt, and how.
 * children: the Doc body's children in order, as { type, heading, text }.
 * A Doc can be rebuilt only when it has exactly one Heading 1 whose text is
 * "My notes" (trimmed, ignoring case) and the marker line somewhere above it.
 * Then every child above My notes is removed and the new outline goes in at
 * the top; My notes and everything under it are never touched.
 * Returns { ok: true, removeCount } or { ok: false, reason } with reason
 * "no-my-notes", "several-my-notes" or "no-marker".
 */
function planRebuild(children) {
  var myNotes = [];
  for (var i = 0; i < children.length; i++) {
    var child = children[i];
    if (String(child.heading) === "HEADING1" && cleanText_(child.text) === cleanText_(MY_NOTES_HEADING)) myNotes.push(i);
  }
  if (!myNotes.length) return { ok: false, reason: "no-my-notes" };
  if (myNotes.length > 1) return { ok: false, reason: "several-my-notes" };
  var hasMarker = false;
  for (var j = 0; j < myNotes[0]; j++) {
    if (isMarkerText_(children[j].text)) hasMarker = true;
  }
  if (!hasMarker) return { ok: false, reason: "no-marker" };
  return { ok: true, removeCount: myNotes[0] };
}

/**
 * The problem listed when planRebuild says a Doc can't be rebuilt. The Doc is
 * left alone.
 */
function rebuildRefusal_(student, reason) {
  var name = student.displayName;
  if (reason === "several-my-notes") {
    return makeProblem_("Skipped", name, name + ": the profile has more than one My notes heading, so it wasn't updated.",
      "Keep one Heading 1 called My notes (make the others normal text), or delete the Doc to have it rebuilt.");
  }
  if (reason === "no-marker") {
    return makeProblem_("Skipped", name, name + ": the profile's \"" + PROFILE_MARKER_PREFIX + "\" line above My notes is missing, so it wasn't updated.",
      "Delete the Doc to have it rebuilt (copy your notes out first), or put that line back at the top.");
  }
  return makeProblem_("Skipped", name, name + ": the profile has no My notes heading, so it wasn't updated.",
    "Add a Heading 1 called My notes, or delete the Doc to have it rebuilt.");
}
