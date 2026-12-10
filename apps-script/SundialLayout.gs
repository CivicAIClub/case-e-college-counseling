/**
 * SundialLayout.gs
 *
 * What this file does: it is the ONLY file that knows how a report card PDF
 * is laid out. It reads the text Google's text recognition gives back for one
 * PDF and finds the student's name and every teacher comment in it.
 *
 * Its interface (the rest of the tool uses only these three functions):
 *   findStudentName(text)  the student's name as written in the PDF, or null.
 *   splitComments(text)    a list of { term, course, teacher, comment }, or
 *                          null if it doesn't recognize the layout. comment
 *                          keeps the teacher's words exactly, with paragraph
 *                          breaks kept as "\n\n" and line breaks inside a
 *                          paragraph joined with a space.
 *   termOrder(term)        a sortable number (bigger is newer) so terms can be
 *                          shown newest first, or null if the label can't be read.
 *
 * Today it reads the PRACTICE layout that Make practice data writes, one PDF
 * per student per term, each line its own paragraph:
 *   PRACTICE REPORT CARD: made-up student. Not from Sundial.
 *   Student: Applewood, Ada
 *   Class of 2028
 *   Term: Fall 2025 End of Term
 *   Course: English 10
 *   Teacher: Mr. Example
 *   Grade: B+
 *   Comment:
 *   <one to three paragraphs>
 *   (more Course blocks; a file may hold more than one Term line)
 * with a line "Practice report card · page N" after every 40 lines, the way a
 * repeated page footer shows up in recognized text. Grades are read past and
 * never shown.
 *
 * What we must learn from a real Sundial PDF before rewriting this file
 * (a later, small PR rewrites only this file):
 *   - How the student's name appears (a "Student:" label? "Last, First"? with
 *     a middle or preferred name?) and where on the page.
 *   - How the term, courses and teachers are labeled, and in what order.
 *   - How midterms are labeled ("Midterm", "Mid-Term", "Interim", "Progress
 *     Report"?), so the Midterm words in Settings catch them.
 *   - Whether grades and comments sit in a table or in paragraphs, and what
 *     text recognition makes of that (tables often come out as plain lines,
 *     columns can come out one after the other).
 *   - What repeats on every page (school name, student name, page numbers,
 *     printed dates), so it can be dropped like the practice footer.
 *   - The size of a typical file (Google converts PDFs of 2 MB or less best).
 *   - The downloaded file name (does it hold the student's name or ID, the
 *     term? Is every download called the same thing?).
 *
 * How it copes with text recognition: lines can come back with extra blank
 * lines, a line split in two, stray spaces and a page footer in the middle of
 * a comment. So: spaces are tidied, blank lines and footers are dropped, and
 * inside a comment a line that doesn't end a sentence (. ! ? or a closing
 * quote after one) is joined to the next line with a space. A line that does
 * end a sentence ends the paragraph. Words are never changed.
 *
 * This file uses no Google services, so the Node tests run it directly.
 */

/**
 * Splits recognized text into tidy lines: runs of spaces become one space,
 * ends are trimmed, and page footers and the practice banner are dropped.
 * Blank lines are kept as "" so callers can see them (the comment reader
 * ignores them).
 */
function layoutLines_(text) {
  var raw = String(text || "").split(/\r\n|\r|\n|\u000b/);
  var out = [];
  for (var i = 0; i < raw.length; i++) {
    var line = raw[i].replace(/[ \t ]+/g, " ").replace(/^ | $/g, "");
    if (isLayoutFooter_(line) || isLayoutBanner_(line)) continue;
    out.push(line);
  }
  return out;
}

/**
 * True for the practice page footer, "Practice report card · page 3"
 * (the dot may come back as another character, or not at all).
 */
function isLayoutFooter_(line) {
  return /^practice report card\s*[^A-Za-z0-9\s]?\s*page\s*\d+$/i.test(line);
}

/**
 * True for the practice banner, "PRACTICE REPORT CARD: made-up student. Not from Sundial."
 */
function isLayoutBanner_(line) {
  return /^practice report card\s*:/i.test(line);
}

/**
 * Reads a label line ("Term: Fall 2025 End of Term") into { label, value }.
 * Returns null for any other line. Labels are matched ignoring case and stray
 * spaces around the colon.
 */
function layoutLabel_(line) {
  var m = /^(student|term|course|teacher|grade|comment)\s*:\s*(.*)$/i.exec(line);
  if (m) return { label: m[1].toLowerCase(), value: m[2].replace(/^\s+|\s+$/g, "") };
  if (/^class of \d{4}$/i.test(line)) return { label: "class", value: line };
  return null;
}

/**
 * True when a line ends a sentence: . ! or ? possibly followed by closing
 * quotes or brackets.
 */
function endsSentence_(text) {
  return /[.!?]["'”’)\]]*$/.test(text);
}

/**
 * The student's name as written in the PDF (the text after "Student:"), or
 * null. If text recognition put the name on the line after the label, that
 * line is used.
 */
function findStudentName(text) {
  var lines = layoutLines_(text);
  for (var i = 0; i < lines.length; i++) {
    var label = layoutLabel_(lines[i]);
    if (!label || label.label !== "student") continue;
    if (label.value) return label.value;
    for (var j = i + 1; j < lines.length; j++) {
      if (!lines[j]) continue;
      return layoutLabel_(lines[j]) ? null : lines[j];
    }
    return null;
  }
  return null;
}

/**
 * Splits a report card's text into { term, course, teacher, comment } items,
 * in the order found. Returns null when the text isn't in the practice layout
 * (no Term, Course and Comment labels), so the caller can show it as read.
 */
function splitComments(text) {
  var lines = layoutLines_(text);
  var items = [];
  var term = "";
  var course = null;
  var teacher = "";
  var inComment = false;
  var paragraphs = [];
  var current = "";
  var saw = { term: false, course: false, comment: false };

  function endParagraph() {
    if (current) paragraphs.push(current);
    current = "";
  }
  function endItem() {
    endParagraph();
    if (course !== null && paragraphs.length) {
      items.push({ term: term, course: course, teacher: teacher, comment: paragraphs.join("\n\n") });
    }
    paragraphs = [];
    inComment = false;
  }

  for (var i = 0; i < lines.length; i++) {
    var line = lines[i];
    if (!line) continue;
    var label = layoutLabel_(line);
    if (label) {
      if (label.label === "term") {
        endItem();
        term = label.value;
        course = null;
        teacher = "";
        saw.term = true;
      } else if (label.label === "course") {
        endItem();
        course = label.value;
        teacher = "";
        saw.course = true;
      } else if (label.label === "teacher") {
        teacher = label.value;
      } else if (label.label === "comment") {
        endParagraph();
        inComment = true;
        saw.comment = true;
        if (label.value) {
          current = label.value;
          if (endsSentence_(current)) endParagraph();
        }
      }
      // Student, Class of and Grade lines are read past. A repeated Student
      // line (a page header) doesn't end the comment it falls inside.
      continue;
    }
    if (!inComment) continue;
    current = current ? current + " " + line : line;
    if (endsSentence_(current)) endParagraph();
  }
  endItem();
  if (!saw.term || !saw.course || !saw.comment) return null;
  return items;
}

/**
 * A sortable number for a term label like "Winter 2026 End of Term": bigger
 * is newer. A school year starting in fall Y has Fall Y, Winter Y+1 and
 * Spring Y+1, so within a calendar year Winter < Spring < Summer < Fall, and a
 * midterm comes before the end-of-term report of the same term. Returns null
 * when the label has no season and year.
 */
function termOrder(term) {
  var text = String(term || "");
  var m = /(fall|autumn|winter|spring|summer)\D{0,3}(\d{4})/i.exec(text);
  var season;
  var year;
  if (m) {
    season = m[1].toLowerCase();
    year = Number(m[2]);
  } else {
    m = /(\d{4})\D{0,3}(fall|autumn|winter|spring|summer)/i.exec(text);
    if (!m) return null;
    season = m[2].toLowerCase();
    year = Number(m[1]);
  }
  var seasonRank = { winter: 1, spring: 2, summer: 3, fall: 4, autumn: 4 }[season];
  var endOfTerm = /mid|interim|progress/i.test(text) ? 0 : 1;
  return year * 100 + seasonRank * 10 + endOfTerm;
}
