/**
 * Match.gs
 *
 * What this file does: it decides which student a name, a PDF or a folder
 * belongs to. It never guesses: something belongs to a student only when it
 * matches exactly one student. Anything else is skipped and listed in Problems.
 *
 * How names match: names are normalized for matching only (lowercase, text in
 * parentheses dropped, apostrophes dropped so O'Brien becomes obrien, commas
 * and periods dropped, hyphens and underscores turned into spaces) and split
 * into words. Each student has two short word sets (first + last, and
 * preferred + last) and one full set (every word of every name). A name
 * matches a student when its words include one of the short sets and every
 * one of its words is in the full set. So "Applewood, Ada", "Ada Marie
 * Applewood" and "Applewood, Addie" all match Ada Marie Applewood (Addie),
 * but "Ada Applewood-Smith" doesn't match Ada Applewood ("smith" is extra).
 *
 * This file uses no Google services, so the Node tests run it directly.
 */

/**
 * Normalizes a name for matching and splits it into words.
 */
function nameWords_(text) {
  var s = String(text || "").toLowerCase();
  s = s.replace(/\([^)]*\)/g, " ");
  s = s.replace(/['‘’ʼ`]/g, "");
  s = s.replace(/[,.]/g, "");
  s = s.replace(/[-_‐-―]/g, " ");
  return splitWords_(s);
}

/**
 * Removes repeated words, keeping the first of each.
 */
function uniqueWords_(words) {
  var seen = {};
  var out = [];
  for (var i = 0; i < words.length; i++) {
    if (seen.hasOwnProperty(words[i])) continue;
    seen[words[i]] = true;
    out.push(words[i]);
  }
  return out;
}

/**
 * The word sets used to match a student: short sets (first + last, and
 * preferred + last when there's a preferred name) and the full set.
 * Worked out once per student and kept on the student object.
 */
function studentWordSets_(student) {
  if (student.wordSets) return student.wordSets;
  var first = nameWords_(student.first);
  var middle = nameWords_(student.middle);
  var last = nameWords_(student.last);
  var preferred = nameWords_(student.preferred);
  var short = [uniqueWords_(first.concat(last))];
  if (preferred.length) short.push(uniqueWords_(preferred.concat(last)));
  var full = {};
  var all = first.concat(middle, last, preferred);
  for (var i = 0; i < all.length; i++) full[all[i]] = true;
  student.wordSets = { short: short, full: full };
  return student.wordSets;
}

/**
 * True when every word of a list is in a set (an object used as a set).
 */
function allIn_(words, set) {
  for (var i = 0; i < words.length; i++) if (!set.hasOwnProperty(words[i])) return false;
  return true;
}

/**
 * Turns a list of words into a set (an object used as a set).
 */
function wordSet_(words) {
  var set = {};
  for (var i = 0; i < words.length; i++) set[words[i]] = true;
  return set;
}

/**
 * True when a name (already split into words) matches a student: it includes
 * one of the student's short sets and has no word outside their full set.
 */
function nameMatchesStudent_(words, student) {
  if (!words.length) return false;
  var sets = studentWordSets_(student);
  if (!allIn_(words, sets.full)) return false;
  var have = wordSet_(words);
  for (var i = 0; i < sets.short.length; i++) {
    if (sets.short[i].length && allIn_(sets.short[i], have)) return true;
  }
  return false;
}

/**
 * The positions (in the students list) of every student a name matches.
 * The caller decides what to do unless there's exactly one.
 */
function studentsMatchingName_(name, students) {
  var words = nameWords_(name);
  var hits = [];
  for (var i = 0; i < students.length; i++) {
    if (nameMatchesStudent_(words, students[i])) hits.push(i);
  }
  return hits;
}

/**
 * Splits a file name into words for matching: apostrophes dropped, then runs
 * of letters and digits, lowercase. "Applewood_Ada_Fall2025.pdf" gives
 * applewood, ada, fall2025, pdf.
 */
function fileNameWords_(name) {
  var s = String(name || "").toLowerCase().replace(/['‘’ʼ`]/g, "");
  return s.match(/[a-z0-9À-ɏ]+/g) || [];
}

/**
 * True when the words of "needle" appear one after another inside "words".
 */
function containsRun_(words, needle) {
  if (!needle.length) return false;
  for (var i = 0; i + needle.length <= words.length; i++) {
    var ok = true;
    for (var j = 0; j < needle.length; j++) {
      if (words[i + j] !== needle[j]) { ok = false; break; }
    }
    if (ok) return true;
  }
  return false;
}

/**
 * Whose PDF is it, going by its file name? It belongs to a student if the
 * name contains exactly one student's Student ID as a whole word, or else if
 * exactly one student's name words (either short set) all appear in it.
 * Returns { index, how } with index -1 when the file name doesn't say.
 */
function matchPdfFileName_(fileName, students) {
  var words = fileNameWords_(fileName);
  var idHits = [];
  for (var i = 0; i < students.length; i++) {
    if (students[i].studentId && containsRun_(words, fileNameWords_(students[i].studentId))) idHits.push(i);
  }
  if (idHits.length === 1) return { index: idHits[0], how: "Student ID in the file name" };
  var have = wordSet_(words);
  var nameHits = [];
  for (var s = 0; s < students.length; s++) {
    var sets = studentWordSets_(students[s]);
    for (var k = 0; k < sets.short.length; k++) {
      if (sets.short[k].length && allIn_(sets.short[k], have)) { nameHits.push(s); break; }
    }
  }
  if (nameHits.length === 1) return { index: nameHits[0], how: "name in the file name" };
  return { index: -1, how: "", several: idHits.length > 1 || nameHits.length > 1 };
}

/**
 * Whose PDF is it, going by its text? Uses SundialLayout's findStudentName.
 * Returns { index, name, reason }: reason is "no name" when the layout gives
 * no name, "none" when the name matches nobody and "several" when it matches
 * more than one student.
 */
function matchPdfText_(text, students) {
  var name = findStudentName(text);
  if (!name) return { index: -1, name: null, reason: "no name" };
  var hits = studentsMatchingName_(name, students);
  if (hits.length === 1) return { index: hits[0], name: name, reason: "" };
  return { index: -1, name: name, reason: hits.length ? "several" : "none" };
}

/**
 * Matches the student folders (their names) to students.
 * Returns one entry per student: { status, folders } where status is
 *   "one"     exactly one folder matches, and it matches only this student
 *   "none"    no folder matches (the tool will make one)
 *   "several" more than one folder matches (the student is skipped)
 *   "shared"  one folder matches, but it also matches another student
 * and folders lists the matching folders' positions.
 */
function matchFolders_(folderNames, students) {
  var hitsByFolder = [];
  for (var f = 0; f < folderNames.length; f++) {
    hitsByFolder.push(studentsMatchingName_(folderNames[f], students));
  }
  var result = [];
  for (var s = 0; s < students.length; s++) {
    var mine = [];
    for (var g = 0; g < folderNames.length; g++) {
      if (hitsByFolder[g].indexOf(s) >= 0) mine.push(g);
    }
    var status = "none";
    if (mine.length > 1) status = "several";
    else if (mine.length === 1) status = hitsByFolder[mine[0]].length === 1 ? "one" : "shared";
    result.push({ status: status, folders: mine });
  }
  return result;
}

/**
 * The name for a folder the tool has to make, following New folder names:
 * "Last, First" or "First Last".
 */
function newFolderName_(student, pattern) {
  if (pattern === "First Last") return trimText_(student.first + " " + student.last);
  if (!student.last) return student.first;
  return student.last + ", " + student.first;
}
