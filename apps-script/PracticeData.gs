/**
 * PracticeData.gs
 *
 * What this file does: it makes practice data for a demo in a scratch Sheet,
 * so nobody ever needs real student data to try the tool. Everything here is
 * made up: the students, their answers, their teachers' comments, the PDFs and
 * the folders.
 *
 * It has two halves:
 *   1. A seeded generator (practiceData_) that returns plain data: questionnaire
 *      rows, report card text and HTML, and folder names. It uses mulberry32
 *      with a fixed seed instead of Math.random, so it gives exactly the same
 *      data every time. The Node tests use the same generator, so most of it is
 *      tested without any fakes.
 *   2. The Make practice data (demo) menu item, which writes that data into
 *      Drive and into the Sheet. It refuses to run unless the questionnaire tab
 *      is missing or empty and both folder links in Settings are blank, so it
 *      can never mix practice files with real ones.
 *
 * Planted on purpose (each shows up as a problem or a special case in the demo):
 *   a PDF named only "report_card (3).pdf", matched by the name inside it;
 *   a PDF for a student who isn't in the questionnaire; the same PDF
 *   downloaded twice under different names; a PDF in a different made-up
 *   layout; a PDF with no text at all; a student with no PDFs; a student whose
 *   answers are all blank; a name with an apostrophe, a two-word last name and
 *   a preferred name; two questionnaire rows sharing one ID; two folders that
 *   both match one student; an answer that starts with "=" and one that starts
 *   with "-"; a non-PDF file and a subfolder in the PDF folder.
 */

// The generator's fixed seed. Changing it changes every practice answer and comment.
var PRACTICE_SEED = 20281031;
var PRACTICE_GRAD_YEAR = 2028;
var PRACTICE_COUNSELORS = ["Mr. Example", "Ms. Sample"];
var PRACTICE_BANNER = "PRACTICE REPORT CARD: made-up student. Not from Sundial.";

// The four end-of-term reports each practice student has: three from the
// sophomore year (2025-26) and the fall of the junior year (2026-27).
var PRACTICE_TERMS = [
  { label: "Fall 2025", year: "sophomore", topic: 0 },
  { label: "Winter 2026", year: "sophomore", topic: 1 },
  { label: "Spring 2026", year: "sophomore", topic: 2 },
  { label: "Fall 2026", year: "junior", topic: 0 }
];

// Courses by year. The first five are always taken; the sixth (an arts
// course) only by some students, so a term has 5 or 6 courses.
var PRACTICE_COURSES = {
  sophomore: [
    { course: "English 10", teacher: "Ms. Quarry", area: "english", topics: ["the coming-of-age novel", "the war poets", "Macbeth"] },
    { course: "World History", teacher: "Mr. Halyard", area: "history", topics: ["the Silk Road", "the French Revolution", "the industrial revolution"] },
    { course: "Algebra II", teacher: "Dr. Lantern", area: "math", topics: ["systems of equations", "exponential functions", "logarithms"] },
    { course: "Biology", teacher: "Ms. Tamarind", area: "science", topics: ["cell respiration", "genetics", "pond ecology"] },
    { course: "Spanish II", teacher: "Sr. Ortolan", area: "language", topics: ["the preterite and the imperfect", "commands", "the subjunctive"] },
    { course: "Studio Art", teacher: "Ms. Corriedale", area: "arts", topics: ["the self-portrait project", "the still-life unit", "the landscape series"] }
  ],
  junior: [
    { course: "English 11", teacher: "Mr. Example", area: "english", topics: ["the American short story"] },
    { course: "United States History", teacher: "Mr. Bellweather", area: "history", topics: ["the Constitutional Convention"] },
    { course: "Precalculus", teacher: "Dr. Lantern", area: "math", topics: ["trigonometric functions"] },
    { course: "Chemistry", teacher: "Ms. Ashgrove", area: "science", topics: ["stoichiometry"] },
    { course: "Spanish III", teacher: "Sr. Ortolan", area: "language", topics: ["the conditional tense"] },
    { course: "Ceramics", teacher: "Ms. Corriedale", area: "arts", topics: ["the wheel-thrown bowl project"] }
  ]
};

var PRACTICE_ACTIVITIES = [
  "the robotics team", "the cross-country team", "the school newspaper", "the farm program",
  "the debate team", "the ceramics studio", "the outing club", "the theater tech crew",
  "the squash team", "the jazz band", "the sustainability committee", "the writing center",
  "the climbing team", "the chess club"
];

// The first twelve practice students are written out by hand because each
// carries one of the planted cases. Students after the twelfth are made up
// from the name pools below.
var PRACTICE_FIXED_STUDENTS = [
  { first: "Ada", middle: "Marie", last: "Applewood", preferred: "Addie", pronouns: "she", plant: "preferred name; downloaded twice" },
  { first: "Theo", middle: "", last: "Van Linden", preferred: "", pronouns: "he", plant: "two-word last name" },
  { first: "Maeve", middle: "Rose", last: "O'Hollis", preferred: "", pronouns: "she", plant: "apostrophe; folder holds a transcript" },
  { first: "Jonah", middle: "", last: "Copperleaf", preferred: "", pronouns: "he", plant: "a PDF with no text; two-sentence autobiography" },
  { first: "Priya", middle: "", last: "Driftmoor", preferred: "", pronouns: "she", plant: "a PDF named report_card (3).pdf" },
  { first: "Felix", middle: "James", last: "Emberfield", preferred: "", pronouns: "he", plant: "a PDF in a different layout" },
  { first: "Lena", middle: "", last: "Fernhollow", preferred: "", pronouns: "they", plant: "two folders match" },
  { first: "Omar", middle: "", last: "Glimmerstone", preferred: "", pronouns: "he", plant: "no PDFs" },
  { first: "Iris", middle: "", last: "Hazelbrook", preferred: "", pronouns: "she", plant: "all answers blank" },
  { first: "Mateo", middle: "", last: "Inkwell", preferred: "Teo", pronouns: "he", plant: "answers starting with = and -" },
  { first: "Wren", middle: "", last: "Juniperhill", preferred: "", pronouns: "they", plant: "shares an ID with the next row" },
  { first: "Kofi", middle: "", last: "Kettleby", preferred: "", pronouns: "he", plant: "shares an ID with the row before" }
];

var PRACTICE_FIRST_NAMES = [
  "Anya", "Bastian", "Celeste", "Dario", "Elodie", "Fintan", "Greta", "Ingrid", "Jasper", "Kaia",
  "Linus", "Mireille", "Nico", "Odessa", "Pascal", "Quinn", "Rosalind", "Soren", "Tova", "Ulric",
  "Vida", "Wilder", "Xiomara", "Yusuf", "Zelda", "Arlo", "Bea", "Cosmo", "Dagny", "Esme"
];
var PRACTICE_LAST_NAMES = [
  "Ashcombe", "Brambleton", "Cinderhall", "Dewberry", "Elmsworth", "Foxglove", "Gorsefield", "Ivywood",
  "Kestrelton", "Lindenhall", "Marigold", "Orchardson", "Primrose", "Quarrington", "Rosethorn",
  "Silverbirch", "Tumbleweed", "Umberlane", "Wrenfield", "Yarrowby", "Zinnwald", "Blackthorn"
];
var PRACTICE_MIDDLE_NAMES = ["Rose", "James", "Claire", "Louis", "Maya", "Wynn", "Elena", "August"];

/**
 * mulberry32: a tiny, well-known random number generator. Given the same seed
 * it always gives the same numbers, which keeps the practice data identical on
 * every run (and in the Node tests).
 */
function mulberry32_(seed) {
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A few helpers around mulberry32: pick from a list, a whole number in a
 * range, a yes/no with some chance, and a shuffled copy of a list.
 */
function practiceRandom_(seed) {
  var next = mulberry32_(seed);
  var r = {};
  r.next = next;
  r.int = function (min, max) { return min + Math.floor(next() * (max - min + 1)); };
  r.pick = function (list) { return list[Math.floor(next() * list.length)]; };
  r.chance = function (p) { return next() < p; };
  r.shuffle = function (list) {
    var copy = list.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(next() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  };
  return r;
}

/**
 * The practice students: names, IDs, emails, pronouns, counselor and two
 * activities each. At least 12, so every planted case is there.
 */
function practiceRoster_(count, rng) {
  var total = Math.max(12, Math.floor(Number(count) || 12));
  var roster = [];
  var combos = [];
  for (var f = 0; f < PRACTICE_FIRST_NAMES.length; f++) {
    for (var l = 0; l < PRACTICE_LAST_NAMES.length; l++) combos.push([PRACTICE_FIRST_NAMES[f], PRACTICE_LAST_NAMES[l]]);
  }
  combos = rng.shuffle(combos);
  for (var i = 0; i < total; i++) {
    var s;
    if (i < PRACTICE_FIXED_STUDENTS.length) {
      var fixed = PRACTICE_FIXED_STUDENTS[i];
      s = { first: fixed.first, middle: fixed.middle, last: fixed.last, preferred: fixed.preferred, pronouns: fixed.pronouns, plant: fixed.plant };
    } else {
      var combo = combos[(i - PRACTICE_FIXED_STUDENTS.length) % combos.length];
      s = {
        first: combo[0],
        middle: rng.chance(0.4) ? rng.pick(PRACTICE_MIDDLE_NAMES) : "",
        last: combo[1],
        preferred: "",
        pronouns: rng.pick(["she", "he", "they"]),
        plant: ""
      };
    }
    s.index = i;
    s.id = "S" + (1001 + i);
    // The twelfth student shares the eleventh student's ID (a planted problem).
    if (i === 11) s.id = "S1011";
    s.email = (s.first + "." + s.last).toLowerCase().replace(/[^a-z.]/g, "") + "@example.org";
    s.counselor = PRACTICE_COUNSELORS[i % 2];
    var activities = rng.shuffle(PRACTICE_ACTIVITIES);
    s.activities = [activities[0], activities[1]];
    s.takesArt = rng.chance(0.6);
    roster.push(s);
  }
  return roster;
}

/**
 * The words that stand in for "she", "her", "is" ... in the comment templates,
 * so a student who uses they/them reads "they are" and "their".
 */
function practicePronouns_(pronouns) {
  if (pronouns === "he") return { sub: "he", Sub: "He", obj: "him", pos: "his", Pos: "His", is: "is", has: "has", s: "s" };
  if (pronouns === "they") return { sub: "they", Sub: "They", obj: "them", pos: "their", Pos: "Their", is: "are", has: "have", s: "" };
  return { sub: "she", Sub: "She", obj: "her", pos: "her", Pos: "Her", is: "is", has: "has", s: "s" };
}

/**
 * Fills a template like "{Name} brings energy to {course}." with a student's
 * first name, pronouns and the course, topic and activity.
 */
function practiceFill_(template, values) {
  return template.replace(/\{(\w+)\}/g, function (all, key) {
    return values.hasOwnProperty(key) ? values[key] : all;
  });
}

// Sentences teachers might write, by subject. Each pool has an overview, a
// specific moment and a look ahead. Every sentence ends with a period.
var PRACTICE_COMMENT_POOLS = {
  english: {
    overview: [
      "{Name} has grown into one of the most careful readers in our section of {course}.",
      "{Name} came to class ready to talk about the reading, and {pos} annotations showed real thought.",
      "{Name} wrote with more confidence and more control this term than at any point last year.",
      "{Name} is a thoughtful presence in {course}, quiet at first but more and more willing to test an idea out loud.",
      "{Name} takes feedback seriously and puts it to work in the very next draft."
    ],
    moment: [
      "{Pos} essay on {topic} made an original argument and supported it with well-chosen quotations.",
      "During our work on {topic}, {Name} connected the reading to {pos} experience with {activity}, and the class followed {pos} lead.",
      "I was especially struck by {pos} revision of the essay on {topic}; {sub} rebuilt the argument instead of simply fixing sentences.",
      "In a seminar on {topic}, {Name} asked the question that kept the whole room talking for the rest of the period."
    ],
    ahead: [
      "Next term I would like {Name} to trust {pos} own voice a little more and to start drafts earlier.",
      "If {sub} keep{s} reading this closely and asking good questions, {sub} will do very well next term.",
      "I look forward to seeing where {pos} writing goes from here."
    ]
  },
  history: {
    overview: [
      "{Name} brought steady effort and real curiosity to {course} this term.",
      "{Name}'s questions in class often pushed our discussions past the textbook.",
      "{Name} reads carefully and comes to class with notes that are a pleasure to see."
    ],
    moment: [
      "{Pos} research project on {topic} was carefully sourced and clearly organized.",
      "In our unit on {topic}, {Name} used primary sources with real care and drew only the conclusions the evidence could support.",
      "{Name} led {pos} group's presentation on {topic} and made sure every member had a part to play.",
      "During a debate about {topic}, {Name} drew on what {sub} had learned from {pos} time with {activity} about listening before answering."
    ],
    ahead: [
      "{Name} should keep working on stating a clear thesis before {sub} start{s} to write.",
      "With a little more attention to the timed essays, {Name} will be ready for the demands of next year."
    ]
  },
  math: {
    overview: [
      "{Name} worked hard in {course} this term, and {pos} persistence paid off on the later assessments.",
      "{Name} is a careful problem solver who checks {pos} work and explains {pos} reasoning clearly.",
      "{Name} does not give up on a hard problem, and {sub} {is} willing to try a second or third approach."
    ],
    moment: [
      "When we studied {topic}, {Name} was often the first to see a pattern and was generous in helping classmates see it too.",
      "{Pos} test on {topic} was one of the strongest in the section.",
      "{Name} came to extra help before the unit test on {topic} with a list of precise questions, which is exactly the right habit."
    ],
    ahead: [
      "Going forward, {Name} should show every step, even when the answer seems obvious.",
      "I hope {Name} keeps asking questions in class; {pos} questions help everyone."
    ]
  },
  science: {
    overview: [
      "{Name} approaches the lab with patience and a good eye for detail.",
      "{Name} has been a reliable lab partner and a careful observer all term.",
      "{Name} asks the kind of questions that show {sub} {is} thinking like a scientist."
    ],
    moment: [
      "In the lab on {topic}, {Name} designed a clean procedure and kept an excellent notebook.",
      "{Name} made a thoughtful connection between {topic} and {pos} work with {activity}, which {sub} shared with the class.",
      "{Pos} lab report on {topic} was precise, especially in the analysis of error."
    ],
    ahead: [
      "Next term I would like {Name} to review the reading before each lab so the experiments make even more sense.",
      "I look forward to seeing {Name} take on more independent work in the spring."
    ]
  },
  language: {
    overview: [
      "{Name} participates willingly in {course} and is not afraid to make mistakes while speaking, which is how languages are learned.",
      "{Name} has made steady progress in {course} and now speaks with more confidence."
    ],
    moment: [
      "{Pos} oral presentation about {activity} was lively, well prepared and full of new vocabulary.",
      "{Name} has a solid grasp of {topic}, though {sub} still need{s} to review before assessments.",
      "In our unit on {topic}, {Name} wrote a short story that the class asked to hear twice."
    ],
    ahead: [
      "{Name} should keep reading in the language outside of class, even a few minutes a day.",
      "With regular vocabulary review, {Name} will be ready for the next level."
    ]
  },
  arts: {
    overview: [
      "{Name} brings energy and focus to the studio.",
      "{Name} works with patience and is willing to start over when a piece isn't working."
    ],
    moment: [
      "{Pos} final piece for {topic} showed real risk-taking and careful craft.",
      "{Name} gives honest, kind feedback in critiques, and classmates listen when {sub} speak{s}.",
      "For {topic}, {Name} drew on {pos} time with {activity}, and the result was the most personal work {sub} {has} made this year."
    ],
    ahead: [
      "I hope {Name} keeps a sketchbook going over the break.",
      "Next term I would like {Name} to try a larger scale and a looser hand."
    ]
  }
};

// Midterm comments are short and generic, the way they usually are.
var PRACTICE_MIDTERM_OPENERS = [
  "{Name} is off to a steady start in {course}.",
  "{Name} has settled into {course} and turns in assignments on time.",
  "So far {Name} has been a positive presence in class."
];
var PRACTICE_MIDTERM_CLOSERS = [
  "{Sub} should keep up with nightly work and come to extra help when something is unclear.",
  "I look forward to the rest of the term."
];

/**
 * Picks n different items from a list, in a random order.
 */
function practicePickSome_(rng, list, n) {
  return rng.shuffle(list).slice(0, Math.min(n, list.length));
}

/**
 * One teacher comment: one to three paragraphs for an end-of-term report,
 * one short generic paragraph for a midterm. Paragraphs are joined with
 * "\n\n", the same way SundialLayout's splitComments returns them.
 */
function practiceComment_(rng, student, courseInfo, topic, isMidterm) {
  var p = practicePronouns_(student.pronouns);
  var values = {
    Name: student.first, course: courseInfo.course, topic: topic,
    activity: student.activities[rng.int(0, 1)],
    sub: p.sub, Sub: p.Sub, obj: p.obj, pos: p.pos, Pos: p.Pos, is: p.is, has: p.has, s: p.s
  };
  if (isMidterm) {
    return practiceFill_(rng.pick(PRACTICE_MIDTERM_OPENERS), values) + " " + practiceFill_(rng.pick(PRACTICE_MIDTERM_CLOSERS), values);
  }
  var pool = PRACTICE_COMMENT_POOLS[courseInfo.area];
  var paragraphCount = rng.int(1, 3);
  var paragraphs = [];
  var overview = practicePickSome_(rng, pool.overview, 2);
  var moment = practicePickSome_(rng, pool.moment, 2);
  if (paragraphCount === 1) {
    paragraphs.push([overview[0], moment[0], rng.pick(pool.ahead)].map(function (t) { return practiceFill_(t, values); }).join(" "));
  } else {
    paragraphs.push([overview[0], overview[1]].map(function (t) { return practiceFill_(t, values); }).join(" "));
    paragraphs.push([moment[0], moment[1]].map(function (t) { return practiceFill_(t, values); }).join(" "));
    if (paragraphCount === 3) paragraphs.push(practiceFill_(rng.pick(pool.ahead), values));
  }
  return paragraphs.join("\n\n");
}

/**
 * The courses a student takes in a school year (5, or 6 with the arts course).
 */
function practiceCourses_(student, year) {
  var list = PRACTICE_COURSES[year];
  return student.takesArt ? list.slice(0, 6) : list.slice(0, 5);
}

/**
 * One report card's entries: for each course, the teacher, a grade (shown in
 * the PDF, never in the profile) and the comment.
 */
function practiceReport_(rng, student, term, isMidterm) {
  var termLabel = term.label + (isMidterm ? " Midterm" : " End of Term");
  var entries = [];
  var courses = practiceCourses_(student, term.year);
  for (var c = 0; c < courses.length; c++) {
    var info = courses[c];
    var topic = info.topics[term.topic % info.topics.length];
    entries.push({
      course: info.course,
      teacher: info.teacher,
      grade: rng.pick(["A", "A-", "B+", "B", "B-", "C+"]),
      comment: practiceComment_(rng, student, info, topic, isMidterm)
    });
  }
  return { term: termLabel, entries: entries };
}

/**
 * The lines of a practice report card, each its own paragraph in the PDF,
 * with "Practice report card · page N" after every 40 lines the way a repeated
 * page footer shows up in recognized text.
 */
function practiceReportLines_(student, report) {
  var lines = [PRACTICE_BANNER, "Student: " + student.last + ", " + student.first, "Class of " + PRACTICE_GRAD_YEAR, "Term: " + report.term];
  for (var e = 0; e < report.entries.length; e++) {
    var entry = report.entries[e];
    lines.push("Course: " + entry.course);
    lines.push("Teacher: " + entry.teacher);
    lines.push("Grade: " + entry.grade);
    lines.push("Comment:");
    var paragraphs = entry.comment.split("\n\n");
    for (var p = 0; p < paragraphs.length; p++) lines.push(paragraphs[p]);
  }
  return practiceAddFooters_(lines);
}

/**
 * Puts the page footer line after every 40 lines.
 */
function practiceAddFooters_(lines) {
  var out = [];
  for (var i = 0; i < lines.length; i++) {
    out.push(lines[i]);
    if ((i + 1) % 40 === 0) out.push("Practice report card · page " + ((i + 1) / 40));
  }
  return out;
}

/**
 * Escapes text for HTML.
 */
function practiceEscapeHtml_(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * Simple HTML with one paragraph per line. Make practice data turns it into a
 * PDF, so a practice run goes through the same text recognition as a real one.
 */
function practicePdfHtml_(lines) {
  var body = "";
  for (var i = 0; i < lines.length; i++) body += "<p>" + practiceEscapeHtml_(lines[i]) + "</p>\n";
  return "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><style>body{font-family:Arial,sans-serif;font-size:11pt}p{margin:0 0 6pt 0}</style></head><body>\n" + body + "</body></html>";
}

/**
 * The file name a practice report card gets, the way a download might be
 * named: "Applewood_Ada_Fall_2025_End_of_Term.pdf".
 */
function practicePdfName_(student, termLabel) {
  return student.last.replace(/\s+/g, "_") + "_" + student.first + "_" + termLabel.replace(/\s+/g, "_") + ".pdf";
}

/**
 * Every practice PDF: one per student per term (four end-of-term reports and
 * two midterms), plus the planted ones. Each has its name, its lines, its
 * HTML, the student it belongs to (-1 for none) and the comments it holds.
 */
function practicePdfs_(rng, roster) {
  var pdfs = [];
  for (var i = 0; i < roster.length; i++) {
    var s = roster[i];
    // Omar has no PDFs; Wren and Kofi share an ID, so they have none either.
    if (i === 7 || i === 10 || i === 11) continue;
    var midtermTerms = practicePickSome_(rng, [0, 1, 2, 3], 2);
    for (var t = 0; t < PRACTICE_TERMS.length; t++) {
      var kinds = [false];
      if (midtermTerms.indexOf(t) >= 0) kinds.unshift(true);
      for (var k = 0; k < kinds.length; k++) {
        var report = practiceReport_(rng, s, PRACTICE_TERMS[t], kinds[k]);
        var lines = practiceReportLines_(s, report);
        var name = practicePdfName_(s, report.term);
        if (i === 4 && t === 2 && !kinds[k]) name = "report_card (3).pdf";
        pdfs.push(practicePdfEntry_(name, lines, i, kinds[k] ? "midterm" : "end of term", report));
        if (i === 0 && t === 0 && !kinds[k]) {
          pdfs.push(practicePdfEntry_(name.replace(/\.pdf$/, " (1).pdf"), lines, i, "downloaded twice", report));
        }
      }
    }
    if (i === 3) {
      pdfs.push(practicePdfEntry_(practicePdfName_(s, "Winter 2026 scan"), [], i, "no text", null));
    }
    if (i === 5) {
      pdfs.push(practicePdfEntry_(s.last + "_" + s.first + "_progress_report.pdf", practiceOtherLayoutLines_(rng, s), i, "different layout", null));
    }
  }
  var stranger = { first: "Zinnia", middle: "", last: "Marchbank", preferred: "", pronouns: "she", activities: ["the jazz band", "the outing club"], takesArt: false };
  var strangerReport = practiceReport_(rng, stranger, PRACTICE_TERMS[0], false);
  pdfs.push(practicePdfEntry_(practicePdfName_(stranger, strangerReport.term), practiceReportLines_(stranger, strangerReport), -1, "not in the questionnaire", strangerReport));
  return pdfs;
}

/**
 * One practice PDF as plain data.
 */
function practicePdfEntry_(name, lines, studentIndex, kind, report) {
  var comments = [];
  if (report) {
    for (var e = 0; e < report.entries.length; e++) {
      comments.push({ term: report.term, course: report.entries[e].course, teacher: report.entries[e].teacher, comment: report.entries[e].comment });
    }
  }
  return { name: name, lines: lines, html: practicePdfHtml_(lines), studentIndex: studentIndex, kind: kind, comments: comments };
}

/**
 * A report in a different made-up layout, with no "Term:", "Course:" or
 * "Comment:" labels, so SundialLayout doesn't recognize it and the profile
 * shows its text as read.
 */
function practiceOtherLayoutLines_(rng, student) {
  var p = practicePronouns_(student.pronouns);
  return [
    "Practice progress report (a different made-up layout)",
    "Report for " + student.first + " " + student.last + ", Grade 10",
    "Semester One",
    "ENGLISH 10 / Ms. Quarry / B+",
    student.first + " has had a good semester in English. " + p.Sub + " should keep reading every night.",
    "ALGEBRA II / Dr. Lantern / B",
    student.first + " is steady in class and asks good questions.",
    "BIOLOGY / Ms. Tamarind / A-",
    student.first + " was a careful lab partner this semester."
  ];
}

// ------------------------------------------------- the practice questionnaire

// The 22 junior questionnaire questions, word for word as the Naviance form
// shows them, without the " *" it adds. The practice tab uses them as headers.
var NAVIANCE_QUESTIONS = [
  "1. Full name (first, middle, last, preferred):",
  "2. Place of birth:",
  "3. Citizenship:",
  "4. Preferred pronouns:",
  "5. What language(s) do you speak at home?",
  "6. Your race/ethnicity:",
  "7. Where have you lived and for how long?",
  "8. Please list your sibling's name, age and school information below:",
  "9. Have either of your parents graduated from a four-year college? If so, where?",
  "10. Please list where you attended school for 9th-11th grade. Please note any repeated years ('22-'23, '23-'24, '24-'25)",
  "11. Why did you enroll at Pomfret?",
  "12. What have been the best and the most challenging parts of your high school experience?",
  "13. Favorite and most challenging academic areas:",
  "14. Which extracurricular activity is most important to you and why?",
  "15. What do you plan to do this upcoming summer?",
  "16. Which faculty at Pomfret support you?",
  "17. Have you considered taking a gap year after you graduate from Pomfret?",
  "18. What is your biggest concern or question about the college process?",
  "19. What colleges or universities, if any, are you thinking about? Why?",
  "20. Possible college major or area of study:",
  "21. Will your family be applying for financial aid?",
  "22. Please write an informal autobiography of about 350 words, telling us about you, your background, family, interests, hopes, and plans for the future. If you plan to attend college, why? Address your strengths, weaknesses, concerns, and any challenges you have faced. Feel free to include anecdotes, stories, and examples. Write openly. The goal for us is to get to know you better and for you to begin to reflect on what is important in your college search process."
];

// The identity columns of the practice tab, the way an export probably has them.
var PRACTICE_ID_HEADERS = ["Student ID", "First name", "Last name", "Email", "Grad year", "Counselor"];

// Made-up homes: where a student was born, their citizenship, the languages
// at home and where they've lived.
var PRACTICE_HOMES = [
  { born: "Hartford, Connecticut", citizenship: "United States", language: "English", lived: "West Hartford, Connecticut, for 14 years, then Pomfret" },
  { born: "Utrecht, the Netherlands", citizenship: "Netherlands and United States", language: "Dutch and English", lived: "Utrecht until I was 9, then Westchester, New York, for 6 years" },
  { born: "Boston, Massachusetts", citizenship: "United States and Ireland", language: "English", lived: "Boston for 10 years, then Portsmouth, New Hampshire, for 5" },
  { born: "Portland, Maine", citizenship: "United States", language: "English", lived: "Portland, Maine, my whole life" },
  { born: "Pune, India", citizenship: "India", language: "Marathi and English", lived: "Pune for 12 years, then Princeton, New Jersey, for 3" },
  { born: "Denver, Colorado", citizenship: "United States", language: "English", lived: "Denver for 8 years, then Providence, Rhode Island, for 7" },
  { born: "Albany, New York", citizenship: "United States", language: "English and some Polish", lived: "Albany until 7th grade, then Saratoga Springs" },
  { born: "Cairo, Egypt", citizenship: "Egypt and United States", language: "Arabic and English", lived: "Cairo until I was 6, then Fairfield, Connecticut" },
  { born: "Seoul, South Korea", citizenship: "South Korea", language: "Korean", lived: "Seoul for 14 years, then Pomfret for 2" },
  { born: "Mexico City, Mexico", citizenship: "Mexico", language: "Spanish and English", lived: "Mexico City for 13 years, with two years in Houston, Texas" },
  { born: "Burlington, Vermont", citizenship: "United States", language: "English", lived: "Burlington, then a farm outside Middlebury since I was 10" },
  { born: "Accra, Ghana", citizenship: "Ghana and United Kingdom", language: "Twi and English", lived: "Accra for 8 years, London for 4, then Worcester, Massachusetts" }
];

var PRACTICE_ETHNICITIES = ["White", "Asian", "Black or African American", "Hispanic or Latino", "Two or more races", "Middle Eastern or North African", "Prefer not to say"];
var PRACTICE_SIBLING_NAMES = ["Sam", "Nora", "Eli", "June", "Max", "Lucy", "Owen", "Ivy", "Rafa", "Tess"];
// Made-up schools for siblings, by age.
var PRACTICE_SCHOOLS = {
  elementary: ["Hillcrest Elementary", "Maple Hollow School"],
  middle: ["Brookside Middle School", "Maple Hollow School"],
  high: ["Lakeview High School", "Riverbend Academy"],
  college: ["a college in Ohio", "a university in California", "a community college near home"]
};

// How each subject area is named in a student's own words, and a major that goes with it.
var PRACTICE_AREAS = {
  english: { said: "English", major: "English or journalism", field: "writing" },
  history: { said: "history", major: "history or political science", field: "history" },
  math: { said: "math", major: "math, maybe engineering", field: "engineering" },
  science: { said: "science", major: "biology, maybe pre-med", field: "biology" },
  language: { said: "Spanish", major: "Spanish and international relations", field: "languages" },
  arts: { said: "studio art", major: "studio art or architecture", field: "art" }
};

// Why an activity matters, in a student's words (short, to fit 250 characters).
var PRACTICE_ACTIVITY_REASONS = [
  "because it's where I found my closest friends at school.",
  "because I'm good at it only when I'm patient, and it taught me patience.",
  "because I get to teach the younger students what someone once taught me.",
  "because it's the one place where I don't think about grades.",
  "because I started as the worst one there and kept showing up."
];

var PRACTICE_ENROLL_REASONS = [
  "I visited on a fall day and everyone said hello. I also wanted to join {activity}.",
  "My old school was very big. I wanted small classes and teachers who know me.",
  "My cousin went here and loved it, and I liked that I could try {activity}.",
  "I wanted to live away from home and grow up a little, and the campus felt right."
];

var PRACTICE_SUMMERS = [
  "Working as a counselor at a summer camp in Maine and reading for fun.",
  "An internship at our town's newspaper, if I get it, and visiting family.",
  "Taking an online coding course and working at a farm stand.",
  "Visiting family in {born} and practicing for {activity}.",
  "Lifeguarding at the town pool and starting my college list."
];

var PRACTICE_GAP_YEARS = [
  "No, I want to go straight to college.",
  "Maybe. I'd like to work for a year and save money first.",
  "I've thought about it, but I don't know enough about it yet.",
  "Yes, I'd love a year of service work before college."
];

var PRACTICE_CONCERNS = [
  "How do I write about myself without sounding like I'm bragging?",
  "Paying for college, and how financial aid works.",
  "Choosing between a big university and a small college.",
  "Whether my grades from sophomore fall will hold me back.",
  "How many schools should I apply to?"
];

var PRACTICE_COLLEGE_PLANS = [
  "Small liberal arts colleges in New England, because I like knowing my teachers.",
  "A big state university with a strong {field} program, and a few small colleges.",
  "I'm not sure yet. Somewhere near a city, with a good {activity} scene.",
  "Colleges with co-op programs, so I can work while I study."
];

// Sentences for the autobiography, by part. {…} is filled with the student's
// own details, so the autobiography and the teacher comments describe the
// same person and the same activities.
var PRACTICE_AUTOBIOGRAPHY = {
  background: [
    "{origin}",
    "At home we speak {language}, and my grandmother still corrects my grammar at dinner.",
    "My family is loud and close, and Sunday dinner is not optional.",
    "My parents both work long hours, so I learned early to look after myself and my younger cousins.",
    "Moving schools taught me how to walk into a room where I don't know anyone.",
    "I am the kind of person who reads the last page of a book first.",
    "Our kitchen table is where every big decision in my family gets made, usually over too much tea.",
    "My mother likes to say that I asked \"why\" before I could say much else."
  ],
  interests: [
    "The thing I care about most at school is {activity}.",
    "I joined {activity} as a freshman because a friend dragged me there, and I stayed because of the people.",
    "This year I am also part of {activity2}, which uses a completely different part of my brain.",
    "On weekends I fix old bicycles, which is mostly an excuse to be outside.",
    "I keep a notebook of questions I want to look up later, and it is almost full.",
    "My favorite moment this fall was a late practice when everything finally clicked.",
    "Last spring I taught two new members of {activity} everything I wish someone had told me in my first week.",
    "I like projects that take a long time and reward patience more than talent."
  ],
  school: [
    "My favorite subject is {fav}, because there is always one more question to ask.",
    "The hardest class for me has been {hard}, and I have spent a lot of evenings at extra help.",
    "{Teacher} told me that a first draft is supposed to be bad, and that changed how I work.",
    "I used to be afraid to speak in class, and now I am usually the one who asks the first question.",
    "Sophomore winter was the hardest term I have had, and I learned to ask for help before things pile up.",
    "I study best in the library after dinner, with my phone in my bag and a list of what I need to finish.",
    "I would rather understand one thing deeply than memorize ten things for a test.",
    "My grades are not perfect, but I can point to the exact moment each one started going up."
  ],
  challenges: [
    "My biggest weakness is that I say yes to too many things.",
    "When my grandfather was sick last year, I learned how to keep going when things at home are hard.",
    "I worry sometimes that I am not as smart as the people around me, but I am getting better at ignoring that voice.",
    "I am still learning to start big assignments early instead of trusting a late night.",
    "Being far from home is harder than I expected, but I have learned to call more and worry less.",
    "I can be stubborn, which helps when a problem is hard and hurts when I should ask for help.",
    "Learning to rest has been harder for me than learning any subject."
  ],
  future: [
    "I want to go to college because I want to keep learning from people who know more than I do.",
    "I am thinking about {major}, but I want to keep my options open.",
    "Someday I would like to work on something that helps the town I grew up in.",
    "I hope to find a college where people care about each other as much as they care about grades.",
    "I am excited and a little nervous about the college process, and I am glad I don't have to do it alone.",
    "Wherever I go, I want to stay part of something like {activity}.",
    "I want my college years to be the time I figure out what kind of work I could do for a whole life."
  ]
};

/**
 * Keeps an answer within the questionnaire's 250-character limit for
 * questions 1 to 20 (cut at a word, never in the middle of one).
 */
function practiceFit_(text) {
  if (text.length <= 250) return text;
  var cut = text.slice(0, 250);
  return cut.slice(0, cut.lastIndexOf(" "));
}

/**
 * Question 1: the student's full name in one of three shapes: with a
 * preferred name in parentheses, with a middle name, or without either.
 */
function practiceFullName_(s) {
  var parts = [s.first];
  if (s.middle) parts.push(s.middle);
  parts.push(s.last);
  return parts.join(" ") + (s.preferred ? " (" + s.preferred + ")" : "");
}

/**
 * The student's siblings, or "None".
 */
function practiceSiblings_(rng) {
  var count = rng.int(0, 2);
  if (!count) return "None, I'm an only child.";
  var names = practicePickSome_(rng, PRACTICE_SIBLING_NAMES, count);
  var out = [];
  for (var i = 0; i < names.length; i++) {
    var age = rng.int(7, 22);
    var level = age < 11 ? "elementary" : (age < 14 ? "middle" : (age < 19 ? "high" : "college"));
    var school = rng.pick(PRACTICE_SCHOOLS[level]);
    out.push(names[i] + ", " + age + ", " + school);
  }
  return out.join("; ");
}

/**
 * The autobiography: anything from two sentences to about 600 words, in
 * paragraphs separated by a blank line.
 */
function practiceAutobiography_(rng, s, values, length) {
  var A = PRACTICE_AUTOBIOGRAPHY;
  if (length === "two sentences") {
    return practiceFill_(A.background[0], values) + " " + practiceFill_(A.interests[0], values);
  }
  var order = ["background", "interests", "school", "challenges", "future"];
  var parts = length === "long" ? order.slice() : practicePickSome_(rng, order, rng.int(2, 4));
  parts.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
  var paragraphs = [];
  for (var p = 0; p < parts.length; p++) {
    var pool = A[parts[p]];
    // The first sentence of each part opens its paragraph; the rest are shuffled.
    var rest = rng.shuffle(pool.slice(1));
    var n = length === "long" ? rest.length - 1 : rng.int(1, 3);
    var picked = [pool[0]].concat(rest.slice(0, n));
    var sentences = [];
    for (var i = 0; i < picked.length; i++) sentences.push(practiceFill_(picked[i], values));
    paragraphs.push(sentences.join(" "));
  }
  return paragraphs.join("\n\n");
}

/**
 * Upper-cases the first letter.
 */
function practiceCapital_(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * One student's 22 answers, in question order. Answers to questions 1 to 20
 * fit in 250 characters; question 21 is Yes, No or Unknown; question 22 is the
 * autobiography. Iris's are all blank, and Mateo's include one starting with
 * "=" and one starting with "-" (both planted).
 */
function practiceAnswers_(rng, s) {
  if (s.index === 8) {
    var blank = [];
    for (var b = 0; b < NAVIANCE_QUESTIONS.length; b++) blank.push("");
    return blank;
  }
  var home = s.index < PRACTICE_HOMES.length ? PRACTICE_HOMES[s.index] : rng.pick(PRACTICE_HOMES);
  var areas = practicePickSome_(rng, ["english", "history", "math", "science", "language", "arts"], 2);
  var fav = PRACTICE_AREAS[areas[0]];
  var hard = PRACTICE_AREAS[areas[1]];
  var courses = practiceCourses_(s, "junior").concat(practiceCourses_(s, "sophomore"));
  var teachers = [];
  for (var c = 0; c < courses.length; c++) {
    if (courses[c].area === areas[0] && teachers.indexOf(courses[c].teacher) < 0) teachers.push(courses[c].teacher);
  }
  var helper = rng.pick(courses).teacher;
  if (teachers.indexOf(helper) < 0) teachers.push(helper);
  var values = {
    activity: s.activities[0], activity2: s.activities[1], born: home.born.split(",")[0],
    origin: /my whole life$/.test(home.lived) ? "I was born in " + home.born + ", and I have lived there my whole life." :
      "I was born in " + home.born + ". Since then I've lived here and there: " + home.lived + ".",
    language: home.language,
    fav: fav.said, hard: hard.said, Teacher: teachers[0], major: fav.major, field: fav.field
  };
  var pronouns = s.pronouns === "he" ? "he/him" : (s.pronouns === "they" ? "they/them" : "she/her");
  var length = s.index === 3 ? "two sentences" : (s.index === 0 || s.index === 2 || rng.chance(0.15) ? "long" : "medium");
  var answers = [
    practiceFullName_(s),
    home.born,
    home.citizenship,
    pronouns,
    home.language,
    rng.pick(PRACTICE_ETHNICITIES),
    home.lived + ".",
    practiceSiblings_(rng),
    rng.pick(["Yes, both. My mom went to a state university and my dad to a small college in Pennsylvania.",
      "My dad did, in Ohio. My mom went to a two-year college.",
      "No, I'd be the first in my family.",
      "Yes, my mom, at a university in " + home.born.split(",")[0] + "."]),
    rng.pick(["Pomfret for 9th, 10th and 11th.",
      "Lakeview High School for 9th ('23-'24), then Pomfret for 10th and 11th.",
      "Riverbend Academy for 9th ('22-'23), then Pomfret, where I repeated 9th ('23-'24), then 10th ('24-'25) and 11th."]),
    practiceFill_(rng.pick(PRACTICE_ENROLL_REASONS), values),
    "Best: " + s.activities[0] + " and my friends there. Most challenging: managing my time in sophomore winter.",
    "Favorite: " + fav.said + ". Most challenging: " + hard.said + ".",
    practiceCapital_(s.activities[0]) + ", " + rng.pick(PRACTICE_ACTIVITY_REASONS),
    practiceFill_(rng.pick(PRACTICE_SUMMERS), values),
    joinAnd_(teachers.slice(0, 2).concat(["my advisor"])) + ".",
    rng.pick(PRACTICE_GAP_YEARS),
    rng.pick(PRACTICE_CONCERNS),
    practiceFill_(rng.pick(PRACTICE_COLLEGE_PLANS), values),
    practiceCapital_(fav.major) + ".",
    rng.pick(["Yes", "No", "Unknown"]),
    practiceAutobiography_(rng, s, values, length)
  ];
  if (s.index === 9) {
    answers[13] = "= equal parts " + s.activities[0] + " and " + s.activities[1] + "; I can't pick one.";
    answers[14] = "- Work at the farm stand\n- Visit my grandparents\n- Read three books from my list";
  }
  for (var a = 0; a < 20; a++) answers[a] = practiceFit_(answers[a]);
  return answers;
}

/**
 * The practice Questionnaire tab: a header row (the identity columns, then
 * the 22 questions) and one row per student. Grad year is a number, the way
 * a spreadsheet import gives it.
 */
function practiceQuestionnaire_(rng, roster) {
  var rows = [PRACTICE_ID_HEADERS.concat(NAVIANCE_QUESTIONS)];
  for (var i = 0; i < roster.length; i++) {
    var s = roster[i];
    rows.push([s.id, s.first, s.last, s.email, PRACTICE_GRAD_YEAR, s.counselor].concat(practiceAnswers_(rng, s)));
  }
  return rows;
}

// ------------------------------------------------------ the practice folders

var PRACTICE_TOP_FOLDER = "Profile Builder practice (demo)";
var PRACTICE_PDF_FOLDER = "Sundial PDFs (demo)";
var PRACTICE_CLASS_FOLDER = "Class of 2028 (demo)";
var PRACTICE_TRANSCRIPT_NAME = "Previous school transcript (demo)";
var PRACTICE_TRANSCRIPT_LINES = [
  "PRACTICE TRANSCRIPT: made-up student. Not a real record.",
  "Maple Hollow School, grades 7 and 8.",
  "This Doc is here to show that the Profile Builder never opens, changes or moves anything else in a student's folder."
];
var PRACTICE_NOTES_NAME = "Download notes (demo).txt";
var PRACTICE_NOTES_TEXT = "Made-up notes. This file isn't a PDF, so the Profile Builder ignores it.";
var PRACTICE_OLD_DOWNLOADS = "Old downloads (demo)";

/**
 * The student folders that already exist before the first build: four named
 * "Last, First", one "First Last", one "Last, First (Preferred)", and Lena's
 * two (a planted problem). Maeve's holds the transcript Doc.
 */
function practiceFolders_(roster) {
  var r = roster;
  return [
    { name: r[0].last + ", " + r[0].first + " (" + r[0].preferred + ")", studentIndex: 0, transcript: false },
    { name: r[1].first + " " + r[1].last, studentIndex: 1, transcript: false },
    { name: r[2].last + ", " + r[2].first, studentIndex: 2, transcript: true },
    { name: r[3].last + ", " + r[3].first, studentIndex: 3, transcript: false },
    { name: r[4].last + ", " + r[4].first, studentIndex: 4, transcript: false },
    { name: r[5].last + ", " + r[5].first, studentIndex: 5, transcript: false },
    { name: r[6].last + ", " + r[6].first, studentIndex: 6, transcript: false },
    { name: r[6].first + " " + r[6].last, studentIndex: 6, transcript: false }
  ];
}

/**
 * All the practice data as plain data: the roster, the questionnaire rows,
 * the PDFs and the folders. Identical on every run for the same count.
 */
function practiceData_(count) {
  var rng = practiceRandom_(PRACTICE_SEED);
  var roster = practiceRoster_(count || 12, rng);
  var pdfs = practicePdfs_(rng, roster);
  var questionnaire = practiceQuestionnaire_(rng, roster);
  return { roster: roster, questionnaire: questionnaire, pdfs: pdfs, folders: practiceFolders_(roster) };
}

// ---------------------------------------------------- Make practice data (demo)

/**
 * Menu item: makes practice data in a new, empty Sheet.
 */
function makePracticeData() {
  return runMenuItem_("Make practice data (demo)", makePracticeDataRun_);
}

/**
 * True when the questionnaire tab is missing or empty and both folder links
 * in Settings are blank: the only time Make practice data may run.
 */
function practiceSheetIsEmpty_(cfg) {
  var rows = readTabText_(cfg.questionnaireTab);
  if (rows) {
    for (var r = 0; r < rows.length; r++) {
      for (var c = 0; c < rows[r].length; c++) if (/\S/.test(rows[r][c])) return false;
    }
  }
  return !/\S/.test(cfg.pdfFolderLink) && !/\S/.test(cfg.studentFoldersLink);
}

/**
 * The refusal, as a Stop problem.
 */
function practiceRefusal_() {
  return stopError_("Make practice data (demo)", "Make practice data only runs in a new, empty Sheet, so it can never mix practice files with real ones.",
    "Make a new, empty Google Sheet, paste the script into it (see Try it in the README), and run Make practice data (demo) there.");
}

/**
 * Make practice data: refuses unless the Sheet is new and empty; then makes
 * the practice folders and PDFs next to the Sheet, writes the Questionnaire
 * tab and fills in the two folder links in Settings.
 */
function makePracticeDataRun_(run) {
  var cfg = readSettingsConfig_();
  run.cfg = cfg;
  if (!practiceSheetIsEmpty_(cfg)) throw practiceRefusal_();
  var data = practiceData_(12);
  var made = makePracticeDriveFiles_(data);
  writePracticeSheet_(cfg, data.questionnaire, made.pdfFolderLink, made.studentFoldersLink);
  run.counts.onList = data.roster.length;
  run.counts.pdfs = made.pdfCount;
  return "Made practice data: " + data.roster.length + " made-up students in the " + cfg.questionnaireTab + " tab, " +
    made.pdfCount + " practice report card PDFs in \"" + PRACTICE_PDF_FOLDER + "\" and " + made.folderCount + " student folders in \"" +
    PRACTICE_CLASS_FOLDER + "\", all inside \"" + PRACTICE_TOP_FOLDER + "\" in the same Drive folder as this Sheet. " +
    "The two folder links are filled in under Settings. Next: run Check my data, then Build profiles.";
}

/**
 * Turns a practice report card's HTML into a PDF blob named like a download.
 * The only place the tool calls setName, and only on a new blob of its own.
 */
function practicePdfBlob_(entry) {
  var pdf = Utilities.newBlob(entry.html, MimeType.HTML, entry.name.replace(/\.pdf$/, ".html")).getAs(MimeType.PDF);
  pdf.setName(entry.name);
  return pdf;
}

/**
 * Makes the practice files in Drive, in the same folder as the Sheet:
 * "Profile Builder practice (demo)" holding "Sundial PDFs (demo)" (the PDFs,
 * a non-PDF file and a subfolder) and "Class of 2028 (demo)" (the student
 * folders that already exist, one with a transcript Doc). Everything it makes
 * is new; it changes nothing that was there.
 */
function makePracticeDriveFiles_(data) {
  var sheetFile = DriveApp.getFileById(SpreadsheetApp.getActive().getId());
  var parents = sheetFile.getParents();
  var home = parents.hasNext() ? parents.next() : DriveApp.getRootFolder();
  var top = home.createFolder(PRACTICE_TOP_FOLDER);
  var pdfFolder = top.createFolder(PRACTICE_PDF_FOLDER);
  var classFolder = top.createFolder(PRACTICE_CLASS_FOLDER);
  for (var i = 0; i < data.pdfs.length; i++) pdfFolder.createFile(practicePdfBlob_(data.pdfs[i]));
  pdfFolder.createFile(Utilities.newBlob(PRACTICE_NOTES_TEXT, MimeType.PLAIN_TEXT, PRACTICE_NOTES_NAME));
  pdfFolder.createFolder(PRACTICE_OLD_DOWNLOADS);
  for (var f = 0; f < data.folders.length; f++) {
    var folder = classFolder.createFolder(data.folders[f].name);
    if (!data.folders[f].transcript) continue;
    var doc = DocumentApp.create(PRACTICE_TRANSCRIPT_NAME);
    var docId = doc.getId();
    var body = doc.getBody();
    body.getChild(0).asParagraph().setText(PRACTICE_TRANSCRIPT_LINES[0]);
    for (var l = 1; l < PRACTICE_TRANSCRIPT_LINES.length; l++) body.appendParagraph(PRACTICE_TRANSCRIPT_LINES[l]);
    doc.saveAndClose();
    DriveApp.getFileById(docId).moveTo(folder);
  }
  return { pdfFolderLink: pdfFolder.getUrl(), studentFoldersLink: classFolder.getUrl(), pdfCount: data.pdfs.length, folderCount: data.folders.length };
}

/**
 * Make practice data's own write helper: the only code allowed to write the
 * questionnaire tab and the two folder links in Settings. It checks again
 * that the Sheet is new and empty, and refuses otherwise. The questionnaire
 * is written with one setValues, and Settings is rewritten with one setValues
 * holding the same values plus the two links.
 */
function writePracticeSheet_(cfg, rows, pdfFolderLink, studentFoldersLink) {
  if (!practiceSheetIsEmpty_(cfg)) throw practiceRefusal_();
  var ss = SpreadsheetApp.getActive();
  var tab = ss.getSheetByName(cfg.questionnaireTab) || ss.insertSheet(cfg.questionnaireTab);
  var grid = padRows_(rows, 1);
  tab.getRange(1, 1, grid.length, grid[0].length).setValues(grid);

  var settings = ss.getSheetByName(TAB_SETTINGS);
  var current = settings.getDataRange().getValues();
  var links = {};
  links[cleanText_("PDF folder")] = pdfFolderLink;
  links[cleanText_("Student folders")] = studentFoldersLink;
  var done = {};
  var out = [];
  for (var r = 0; r < current.length; r++) {
    var line = current[r].slice();
    while (line.length < 3) line.push("");
    var key = cleanText_(cellText_(line[0]));
    if (links.hasOwnProperty(key) && !done[key]) {
      line[1] = links[key];
      done[key] = true;
    }
    out.push(line);
  }
  var defaults = settingsDefaults_();
  for (var d = 0; d < defaults.length; d++) {
    var k = cleanText_(defaults[d].key);
    if (links.hasOwnProperty(k) && !done[k]) out.push([defaults[d].key, links[k], defaults[d].note]);
  }
  var settingsGrid = padRows_(out, 3);
  settings.getRange(1, 1, settingsGrid.length, settingsGrid[0].length).setValues(settingsGrid);
}
