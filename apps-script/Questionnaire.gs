/**
 * Questionnaire.gs
 *
 * What this file does: it reads the questionnaire tab (already turned into
 * text by Code.gs) and turns each row into a student: their key (Student ID
 * or email), their name, grad year and counselor, and their answers grouped
 * into sections. It also applies the "Only build for counselor" filter.
 *
 * Why it works by keyword: we don't know yet exactly how a Naviance export
 * names its columns, so every column is found by a keyword from Settings (for
 * example "first name"), and every column that isn't a name, ID or skip
 * column is simply treated as a question. A different header needs no code
 * change, only a different keyword in Settings.
 *
 * This file uses no Google services, so the Node tests run it directly.
 */

/**
 * Finds the one column whose header matches a keyword from Settings.
 * The header is cleaned first (runs of spaces and line breaks become one space,
 * case is ignored). A keyword can list alternatives ("grad year or class of"):
 * they're tried in order and the first that matches exactly one header is used.
 * A header that equals the keyword exactly wins over headers that only contain it.
 * Returns { index } (or index -1 when nothing matches), or { index: -1, several }
 * when the first alternative that matches anything matches more than one header.
 */
function findColumn_(headers, keyword) {
  var alternatives = [];
  var parts = String(keyword || "").split(/\s+or\s+/i);
  for (var p = 0; p < parts.length; p++) {
    var alt = cleanText_(parts[p]);
    if (alt) alternatives.push(alt);
  }
  if (!alternatives.length) return { index: -1, notUsed: true };
  for (var a = 0; a < alternatives.length; a++) {
    var exact = [];
    var contains = [];
    for (var i = 0; i < headers.length; i++) {
      var header = cleanText_(headers[i]);
      if (!header) continue;
      if (header === alternatives[a]) exact.push(i);
      else if (header.indexOf(alternatives[a]) >= 0) contains.push(i);
    }
    if (exact.length === 1) return { index: exact[0], exact: true, alternative: alternatives[a] };
    if (exact.length > 1) return { index: -1, several: exact, alternative: alternatives[a] };
    if (contains.length === 1) return { index: contains[0], exact: false, alternative: alternatives[a] };
    if (contains.length > 1) return { index: -1, several: contains, alternative: alternatives[a] };
  }
  return { index: -1 };
}

/**
 * The stop message for a keyword that matches several headers.
 */
function severalColumnsStop_(settingKey, found, headers) {
  var names = [];
  for (var i = 0; i < found.several.length; i++) {
    var h = String(headers[found.several[i]]).replace(/\s+/g, " ").replace(/^ | $/g, "");
    names.push("\"" + (h.length > 60 ? h.slice(0, 57) + "..." : h) + "\"");
  }
  return stopError_("Settings: " + settingKey,
    "The keyword \"" + found.alternative + "\" (" + settingKey + " in Settings) matches more than one questionnaire column: " + names.join(", ") + ".",
    "Change " + settingKey + " in Settings to words that appear in only one of those headers, then run again.");
}

/**
 * Removes Naviance's required-field mark (a trailing "*") and tidies spaces,
 * so a header can be shown as a question. The question's number stays.
 */
function questionText_(header) {
  return String(header).replace(/\s+/g, " ").replace(/^ | $/g, "").replace(/\s*\*+$/, "").replace(/\s+$/, "");
}

/**
 * Works out which column is which: the name, key, grad year and counselor
 * columns, the columns to skip, and every other column as a question (split
 * into section and question at the Section separator). Stops the run with a
 * plain-English message when a required column can't be found.
 */
function readColumns_(headers, cfg) {
  var cols = cfg.columns;
  var layout = { headers: headers };
  function find(field, settingKey) {
    var found = findColumn_(headers, cols[field]);
    if (found.several) throw severalColumnsStop_(settingKey, found, headers);
    return found;
  }
  var studentId = find("studentId", "Column: Student ID");
  var email = find("email", "Column: Email");
  var first = find("firstName", "Column: First name");
  var last = find("lastName", "Column: Last name");
  layout.studentId = studentId.index;
  layout.email = email.index;
  layout.preferredName = find("preferredName", "Column: Preferred name").index;
  layout.gradYear = find("gradYear", "Column: Grad year").index;
  layout.counselor = find("counselor", "Column: Counselor").index;
  layout.firstName = -1;
  layout.lastName = -1;
  layout.name = -1;
  layout.nameIsQuestion = false;

  if (first.index >= 0 && last.index >= 0) {
    layout.nameMode = "firstLast";
    layout.firstName = first.index;
    layout.lastName = last.index;
  } else {
    var name = find("name", "Column: Name");
    if (name.index < 0) {
      throw stopError_("Settings: Column: Name",
        "The questionnaire needs First name and Last name columns, or one Name column, and no header matched \"" +
          (cols.firstName || "(blank)") + "\" and \"" + (cols.lastName || "(blank)") + "\", or \"" + (cols.name || "(blank)") + "\".",
        "Set Column: First name and Column: Last name (or Column: Name) in Settings to words from the right headers, then run again.");
    }
    layout.nameMode = "single";
    layout.name = name.index;
    // A Name column found only because its header contains the keyword (like
    // question 1, "Full name (first, middle, last, preferred):") is also a
    // question, so its answer still appears in the profile.
    layout.nameIsQuestion = !name.exact;
  }

  if (studentId.index >= 0) {
    layout.key = studentId.index;
    layout.keyLabel = "Student ID";
  } else if (email.index >= 0) {
    layout.key = email.index;
    layout.keyLabel = "email";
  } else {
    throw stopError_("Settings: Column: Student ID",
      "The questionnaire needs a Student ID column or an Email column so each student can be told apart.",
      "Set the keyword under Column: Student ID or Column: Email in Settings.");
  }

  if (cfg.onlyCounselor && layout.counselor < 0) {
    throw stopError_("Settings: Only build for counselor",
      "Only build for counselor is set to \"" + cfg.onlyCounselor + "\", but no questionnaire column matches \"" + (cols.counselor || "(blank)") + "\" (Column: Counselor).",
      "Add the Counselor column to the questionnaire tab or fix Column: Counselor in Settings, or clear Only build for counselor.");
  }

  var identity = {};
  var idCols = [layout.studentId, layout.email, layout.firstName, layout.lastName, layout.preferredName, layout.gradYear, layout.counselor];
  for (var k = 0; k < idCols.length; k++) if (idCols[k] >= 0) identity[idCols[k]] = true;
  if (layout.name >= 0 && !layout.nameIsQuestion) identity[layout.name] = true;

  layout.questions = [];
  for (var i = 0; i < headers.length; i++) {
    var clean = cleanText_(headers[i]);
    if (!clean || identity[i]) continue;
    if (containsAny_(clean, cfg.skipColumns)) continue;
    var raw = String(headers[i]);
    var section = "Answers";
    var question = raw;
    var sep = cfg.sectionSeparator;
    if (sep && raw.indexOf(sep) >= 0) {
      var cut = raw.indexOf(sep);
      section = raw.slice(0, cut).replace(/\s+/g, " ").replace(/^ | $/g, "") || "Answers";
      question = raw.slice(cut + sep.length);
    }
    layout.questions.push({
      index: i,
      header: raw,
      section: section,
      question: questionText_(question),
      leftOut: containsAny_(clean, cfg.leaveOut)
    });
  }
  return layout;
}

/**
 * True when cleaned text contains any of the cleaned words in the list.
 */
function containsAny_(cleanedText, words) {
  for (var i = 0; i < (words || []).length; i++) {
    if (words[i] && cleanedText.indexOf(words[i]) >= 0) return true;
  }
  return false;
}

/**
 * Reads a name typed in one column. "Last, First Middle" when there's a comma;
 * otherwise the first word is the first name, the last word the last name and
 * any words between are middle names. Text in parentheses is a preferred name.
 * manyWords is true for four or more words without parentheses, where the
 * first and last name may be read wrong.
 */
function parseFullName_(text) {
  var raw = String(text || "").replace(/\s+/g, " ").replace(/^ | $/g, "");
  var preferred = "";
  var paren = /\(([^)]*)\)/.exec(raw);
  if (paren) preferred = paren[1].replace(/^\s+|\s+$/g, "");
  var hadParens = raw.indexOf("(") >= 0;
  var rest = raw.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").replace(/^ | $/g, "");
  var first = "";
  var middle = "";
  var last = "";
  var wordCount = 0;
  if (rest.indexOf(",") >= 0) {
    var cut = rest.indexOf(",");
    last = rest.slice(0, cut).replace(/^\s+|\s+$/g, "");
    var given = splitWords_(rest.slice(cut + 1).replace(/,/g, " "));
    first = given[0] || "";
    middle = given.slice(1).join(" ");
    wordCount = splitWords_(last).length + given.length;
  } else {
    var words = splitWords_(rest);
    wordCount = words.length;
    if (words.length === 1) {
      first = words[0];
    } else if (words.length >= 2) {
      first = words[0];
      last = words[words.length - 1];
      middle = words.slice(1, words.length - 1).join(" ");
    }
  }
  return { first: first, middle: middle, last: last, preferred: preferred, manyWords: !hadParens && wordCount >= 4 };
}

/**
 * Splits text on spaces into non-blank words.
 */
function splitWords_(text) {
  var parts = String(text || "").split(/\s+/);
  var out = [];
  for (var i = 0; i < parts.length; i++) if (parts[i]) out.push(parts[i]);
  return out;
}

/**
 * Trims the ends of text.
 */
function trimText_(text) {
  return String(text === null || text === undefined ? "" : text).replace(/^\s+|\s+$/g, "");
}

/**
 * Says "Two", "Three" ... for small counts, so messages read naturally.
 */
function countWord_(n) {
  var words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
  return n < words.length ? words[n] : String(n);
}

/**
 * Joins row numbers as "5 and 13" or "5, 9 and 13".
 */
function joinAnd_(items) {
  if (items.length <= 1) return items.join("");
  return items.slice(0, items.length - 1).join(", ") + " and " + items[items.length - 1];
}

/**
 * The student's name as the profile's title: First Last, with the preferred
 * name in parentheses when it differs from the first name.
 */
function studentTitle_(student) {
  var name = trimText_(student.first + " " + student.last);
  if (student.preferred && cleanText_(student.preferred) !== cleanText_(student.first)) {
    name += " (" + student.preferred + ")";
  }
  return name;
}

/**
 * Turns the questionnaire tab (text, header row first) into students.
 * Returns { students, problems, blankRows, notOnList, layout }.
 * Every valid student is returned (they're all used for matching, so a PDF of
 * another counselor's student is recognized); onList says whether to build them.
 * Rows sharing a key, rows with a key but no name and rows with a name but no
 * key are skipped and listed in problems. Fully blank rows are only counted.
 */
function readStudents_(values, cfg) {
  if (!values || !values.length) {
    throw stopError_("Questionnaire", "The " + cfg.questionnaireTab + " tab is empty.",
      "Import the questionnaire export into it (row 1 is the header, one row per student), then run again.");
  }
  var headers = values[0];
  var layout = readColumns_(headers, cfg);
  var problems = [];
  var blankRows = 0;
  var candidates = [];

  function cell(row, index) {
    if (index < 0 || index >= row.length) return "";
    return String(row[index] === null || row[index] === undefined ? "" : row[index]);
  }

  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    var rowNumber = r + 1;
    var name;
    if (layout.nameMode === "firstLast") {
      name = { first: trimText_(cell(row, layout.firstName)), middle: "", last: trimText_(cell(row, layout.lastName)), preferred: "", manyWords: false };
    } else {
      name = parseFullName_(cell(row, layout.name));
    }
    if (layout.preferredName >= 0 && trimText_(cell(row, layout.preferredName))) {
      name.preferred = trimText_(cell(row, layout.preferredName));
    }
    var hasName = !!(name.first || name.last);
    var key = trimText_(cell(row, layout.key));
    var shownName = trimText_(name.first + " " + name.last);
    if (!hasName && !key) {
      blankRows++;
      continue;
    }
    if (!hasName) {
      problems.push(makeProblem_("Skipped", "Questionnaire row " + rowNumber,
        "Row " + rowNumber + " has a " + layout.keyLabel + " (" + key + ") but no name. Skipped.",
        "Add the student's name to that row, then run again."));
      continue;
    }
    if (!key) {
      problems.push(makeProblem_("Skipped", shownName + " (questionnaire row " + rowNumber + ")",
        "Row " + rowNumber + " (" + shownName + ") has no " + layout.keyLabel + ". Skipped.",
        "Add their " + layout.keyLabel + " to that row, then run again."));
      continue;
    }
    var sectionsByName = {};
    var sections = [];
    var hasAnswers = false;
    for (var q = 0; q < layout.questions.length; q++) {
      var question = layout.questions[q];
      if (question.leftOut) continue;
      var answer = trimText_(cell(row, question.index));
      if (answer) hasAnswers = true;
      if (!sectionsByName.hasOwnProperty(question.section)) {
        sectionsByName[question.section] = { name: question.section, questions: [] };
        sections.push(sectionsByName[question.section]);
      }
      sectionsByName[question.section].questions.push({ question: question.question, answer: answer });
    }
    var counselor = layout.counselor >= 0 ? trimText_(cell(row, layout.counselor)) : "";
    candidates.push({
      row: rowNumber,
      key: key,
      keyNorm: cleanText_(key),
      keyLabel: layout.keyLabel,
      studentId: layout.studentId >= 0 ? trimText_(cell(row, layout.studentId)) : "",
      email: layout.email >= 0 ? trimText_(cell(row, layout.email)) : "",
      first: name.first,
      middle: name.middle,
      last: name.last,
      preferred: name.preferred,
      manyWords: name.manyWords,
      displayName: shownName,
      gradYear: layout.gradYear >= 0 ? trimText_(cell(row, layout.gradYear)) : "",
      counselor: counselor,
      onList: !cfg.onlyCounselor || cleanText_(counselor) === cleanText_(cfg.onlyCounselor),
      hasAnswers: hasAnswers,
      sections: sections
    });
  }

  // Two rows with the same key can't be told apart, so both are skipped.
  var byKey = {};
  for (var c = 0; c < candidates.length; c++) {
    var k = candidates[c].keyNorm;
    if (!byKey[k]) byKey[k] = [];
    byKey[k].push(candidates[c]);
  }
  var students = [];
  var reported = {};
  for (var s = 0; s < candidates.length; s++) {
    var group = byKey[candidates[s].keyNorm];
    if (group.length === 1) {
      students.push(candidates[s]);
      continue;
    }
    if (reported[candidates[s].keyNorm]) continue;
    reported[candidates[s].keyNorm] = true;
    var rowNumbers = [];
    for (var g = 0; g < group.length; g++) rowNumbers.push(String(group[g].row));
    var keyWord = layout.keyLabel === "email" ? "email" : "ID";
    problems.push(makeProblem_("Skipped", "Questionnaire rows " + joinAnd_(rowNumbers),
      countWord_(group.length) + " questionnaire rows share the " + keyWord + " " + candidates[s].key + ". Skipped " + (group.length === 2 ? "both" : "all of them") + ".",
      "Rows " + joinAnd_(rowNumbers) + " use the same " + keyWord + ". Fix it in the wrong row, then run again."));
  }

  if (layout.nameMode === "single" && students.length) {
    problems.push(makeProblem_("Check", "Settings: Column: Name", "Name read from one column: check it.",
      "There are no separate First name and Last name columns, so each name was split from one column. Check the names in Profiles built, or set Column: First name and Column: Last name in Settings if the export has them."));
    for (var m = 0; m < students.length; m++) {
      if (students[m].manyWords) {
        problems.push(makeProblem_("Check", students[m].displayName,
          students[m].displayName + ": four or more words without parentheses, so the first and last name may be read wrong.",
          "Check this student's profile. Putting the preferred name in parentheses in the questionnaire fixes it."));
      }
    }
  }

  var notOnList = 0;
  for (var n = 0; n < students.length; n++) if (!students[n].onList) notOnList++;
  return { students: students, problems: problems, blankRows: blankRows, notOnList: notOnList, layout: layout };
}
