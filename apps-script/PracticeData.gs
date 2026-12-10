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
      "During a debate about {topic}, {Name} drew on what {sub} had learned on {activity} about listening before answering."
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
      "{Name} has a solid grasp of {topic}, though {sub} still need{s} to review it before assessments.",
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
