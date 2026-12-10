This text is the build spec for Case E, the Student Profile Builder. Do the setup below first. Then, if docs/spec.md doesn't exist yet in the repo, save this whole text as docs/spec.md, word for word (if it was given to you as a file, copy the file into place instead of retyping it). From then on docs/spec.md is the spec: re-read it whenever your context gets summarized or you start in a new chat, and never rewrite it. Your own calls go in docs/decisions.md; where the two differ, docs/decisions.md wins, except that the safety rules and the safety test always win over both.

# Where you're working, and setup

Do this before anything else. The person who started you is a student on the club team. They may be running you in Cursor or in Claude Code, opened in the repo, in an empty folder, or somewhere else, and their laptop may not be set up yet.

The repo is CivicAIClub/case-e-college-counseling on GitHub: https://github.com/CivicAIClub/case-e-college-counseling. It's public and stands alone. All work for this job happens in that one repo, on one branch, in one pull request.

1. Find or get the repo. Run git remote get-url origin. If it names CivicAIClub/case-e-college-counseling, you're in the right place. If the open folder is empty, clone into it: git clone https://github.com/CivicAIClub/case-e-college-counseling.git . (with the dot). If it's any other folder, clone into a new subfolder named case-e-college-counseling and do everything inside it: run every command from there, and read every path in this spec as starting at the repo root. Never change any other repo or folder.
2. Check the tools: git --version; node -v must print v22 or higher; npm -v.
3. Check the Git identity: git config user.name and git config user.email must both be set.
4. Get up to date: git checkout main, then git pull origin main.
5. Make the branch: feature/profile-builder. If it already exists (locally or on GitHub) from an earlier run, check it out, pull it, and continue from docs/decisions.md instead of starting over.
6. Check GitHub access: git push --dry-run -u origin feature/profile-builder, and gh auth status if gh is installed.

Setup blockers are the only reason to stop before the Done checklist. If Git or Node 22 is missing, the Git name or email isn't set, or the repo can't be cloned, stop and tell the person in plain English exactly what to do, one step per line (Node: the LTS installer from nodejs.org, then restart Cursor or Claude Code; Git identity: the two git config --global commands, with their own name and the email on their GitHub account; GitHub sign-in: GitHub Desktop, or gh auth login), and ask them to reply "continue". Don't install software yourself. A failed push or a missing gh is not a blocker: keep committing locally and carry on (see below).

GitHub rules for this job:
- main is protected. Never push to main, never force-push, never merge, never delete a branch, and never change the repo's settings, rulesets or .github/CODEOWNERS.
- One branch, feature/profile-builder, and one pull request from it into main. Don't touch any other branch.
- Commit after every milestone with a plain-English message, and push the branch each time.
- Open the pull request only at the end, with the template in .github/pull_request_template.md filled in. Reviewers are requested automatically. If gh isn't installed or signed in, push the branch and give the person the compare link (the repo address followed by /compare/main...feature/profile-builder) to open it themselves.
- Never commit secrets, IDs, links to Sheets, Docs or Drive, or anything from a real student.

# Before you build

Read AGENTS.md, .cursor/rules/ and README.md first. They were written before this spec. They describe an older demo (two Sheets of typed-in comments) and list "source disagreements". Where anything in the repo disagrees with this spec, this spec wins, and milestone 1 brings those files in line with it.

This spec is the whole job. Build everything in it in one run, into one pull request: reading the questionnaire, reading report card PDFs, matching them to students, finding or making each student's folder, writing and rebuilding the profile Docs, the version 2 groundwork, the practice data, the tests and the docs. Work through the milestones near the end in order. After each one, run npm test, commit, and push the branch. If a push fails (not logged in, no permission), keep committing locally, carry on, and say so when you stop.

Don't ask me questions, and don't stop to offer options or show a question box. When something is unclear, make the most reasonable call, write it in docs/decisions.md, and keep going. Stop only when every item in the Done checklist is true, or for a setup blocker.

Commit messages and the PR description never include Co-authored-by, Generated with, Made-with, Claude-Session or any other AI attribution line. Don't merge, don't push to main, and don't edit .github/CODEOWNERS.

# Situation

Mr. Wolanin, Senior Associate Director of College Counseling at Pomfret School, writes about 40 college recommendation letters a year. For each one he opens the student's report cards in Sundial (the school's report card system), reads the teacher comments, and copies the lines that stand out into a Google Doc. He adds lines from the student's junior questionnaire (often the autobiography at the end), his own notes and sometimes parent input, and then writes the letter himself. AI drafts he tried felt stiff and didn't sound like him, so the letters stay his.

He keeps a Drive folder for every counselee, made by hand: a College Counseling folder, then Counselees, then one folder per class year, then one folder per student. Each student folder already holds things like previous-school transcripts and his notes.

Juniors fill out the questionnaire in Naviance, sitting with the counseling team, in the fall (this year at the end of October). It has 22 questions (listed under Input 1). The first 21 are short: each answer is at most 250 characters, and one is a Yes, No or Unknown choice. The last is an informal autobiography of about 350 words (up to 5,000 characters), which is where counselors find most of what they quote. Counselors read the answers by clicking through each student's profile; nobody exports them today. After the questionnaire, the four counselors split the junior class between them ("the draft").

Nobody at Pomfret has Sundial API access. But a counselor can open a student's page in Sundial and download a report card as a PDF, one term at a time. There are six a year: a midterm and an end-of-term report for each of the three terms (Fall, Winter, Spring). Midterm comments are usually generic, so counselors really only read the end-of-term ones. So the plan: a counselor downloads a student's end-of-term report cards into one Drive folder, and this tool does the rest.

We're building the Student Profile Builder: a Google Apps Script in a Google Sheet. The counselor clicks Profile Builder > Build profiles, and for every junior on their list the tool puts one profile Doc in that student's folder: the questionnaire answers, every end-of-term teacher comment from the PDFs, a "Standout comments" section, and a "My notes" section the tool never touches. Run it again and each Doc is brought up to date, with nothing duplicated and the counselor's notes untouched. He still writes every letter. The tool only gathers and organizes.

Mr. Wolanin wants every counselor to use it, so it has to handle the whole junior class (about 130 students), with each counselor building their own counselees in their own Drive.

This is a plain program: no AI, no model calls, no network. The same input gives the same Docs every time. Version 2, later and only after the school sets it up, will ask Gemini (through the school's own Google Cloud account) to pick the standout comments. This PR builds and tests the pieces version 2 needs, with no network, and doesn't connect them to anything.

The person running it is a counselor, or for practice a high school student on the club team, following the README in their own school Google account. They're not technical. Every message the tool shows says in plain English what happened and what to do next.

# What we don't know yet

- What's inside a real Sundial report card PDF: how the name, term, courses, teachers and comments are laid out, and what the file is called when it downloads. (We do know each PDF is one term.) Everything about the layout lives in apps-script/SundialLayout.gs and nowhere else. This PR writes it for the practice layout below. When the layout isn't recognized, the profile still works (the fallback under Teacher comments). A later, small PR rewrites only that file for the real layout.
- How a Naviance export names its columns: whether each question's column is the full question text, with or without its number, and which student columns come with it (ID, email, first and last name, class year, counselor). Columns are found by keywords in Settings, so a different header needs no code change. The questions themselves are known (Input 1); they have no sections.
- Whether a Naviance export has a student ID, an email, a counselor column or a grad year. Only a name and one of student ID or email are required.

# Safety rules (they don't bend)

The safety test enforces them. Never weaken it to make something pass. If a safety rule seems to block something, don't weaken it: write it in docs/decisions.md, leave that piece out, keep going, and say so when you stop.

1. Made-up students only. The repo is public and counseling data is sensitive. Never put a real student's name, email, answer, comment or grade, or any PDF, in code, tests, fixtures, docs, commit messages, PR text or screenshots. Invented names only ("Applewood, Ada"). Practice emails end in @example.org. Never commit a Sheet, Doc, file or folder ID or link.
2. You never see real data and never ask for it. Never ask anyone to paste a real report card, answer or file name into this chat.
3. No network and no AI. No UrlFetchApp, no fetch, no VertexAI service, no calls to any model or outside service. Nothing leaves Google Drive. No new dependencies.
4. Never shares anything. No addEditor(s), addViewer(s), addCommenter(s), setSharing, setOwner or Drive.Permissions. The tool never changes who can see a file. Every Doc and folder it makes gets the access of the folder it's put in.
5. Never deletes, trashes, renames, moves or edits the counselor's files. No setTrashed, removeFile, removeFolder, setName (the one exception: naming a new practice PDF's blob in PracticeData.gs), makeCopy, Drive.Files.remove, Drive.Files.update or Drive.Files.delete. PDFs are only read. Existing folders and files in a student's folder are never touched; the tool only adds its own Doc. The only content it ever removes is the part of its own profile Doc above "My notes".
6. Never touches "My notes", and never edits a Doc it didn't make (see Rebuilding).
7. Never guesses a student. A PDF, a row or a folder belongs to a student only when it matches exactly one student. Anything else is skipped and listed in Problems.
8. Copies text exactly. Nothing in the tool drafts, summarizes, shortens or rewrites what students or teachers wrote.
9. No email, no triggers. No GmailApp, MailApp or ScriptApp. It runs only when someone clicks the menu.

# The Sheet

One Google Sheet is the tool's control panel. It holds the script and these tabs:

| Tab | Made by | Written by the tool? |
|---|---|---|
| Questionnaire (name set in Settings) | The counselor (an import from Naviance, or a Google Form's responses later) | Never, except Make practice data into an empty one |
| Settings | Any menu item, once, with defaults | Created once, then only people edit it |
| Profiles built | The tool | Yes: one row per student, updated in place |
| PDFs read | The tool | Yes: one row per PDF, updated in place |
| Problems | The tool | Yes: rebuilt by every Check my data and Build profiles (see The menu) |
| Run log | The tool | Yes: one row added per run, never cleared |

Each counselor uses their own copy of the Sheet (File > Make a copy carries the script along). A Google Form can send its responses to this Sheet as a new tab later; setting Questionnaire tab to that tab's name is all it takes.

Every write goes through helpers in Code.gs, and each helper throws on any other tab name:
- writeTab_(name, rows): only Problems. Clears the tab (values and formats), rewrites it, creates it if missing.
- upsertRows_(name, keyColumn, rows): only Profiles built and PDFs read. Updates the row with the same key, or adds one; never deletes rows.
- createTabOnce_(name, rows): only Settings. Does nothing if the tab exists.
- appendRunLog_(row): only Run log.
PracticeData.gs has its own write helper, the only code allowed to write the questionnaire tab and to fill in the two folder links in Settings. It refuses to run unless the questionnaire tab is missing or empty and both links are blank (see Make practice data).

# Settings

Settings is Key | Value | Note, created once with these defaults. A missing or unreadable value falls back to its default with a warning in the finish message. Words people type (Yes, No, the folder name patterns) are read ignoring case and spaces at the ends; a value that isn't allowed is ignored, the default is used, and the finish message says so.

- Questionnaire tab: Questionnaire
- Column: Student ID = student id (optional)
- Column: Email = email (optional)
- Column: First name = first name
- Column: Last name = last name
- Column: Name = student name or full name or name (used only when First name and Last name aren't both found; "full name" finds question 1)
- Column: Preferred name = preferred name (optional; not just "preferred", which question 1 and question 4 both contain)
- Column: Grad year = grad year (optional; also accepts the keyword "class of")
- Column: Counselor = counselor (optional)
- Skip columns with: timestamp, date completed, completed on (comma-separated keywords; matching columns aren't treated as questions)
- Leave out questions with: (blank) Comma-separated keywords. A question whose header contains one is read but never written into any profile. Blank means every question is shown. The counseling office decides; the note says so.
- Section separator: | (the part of a header before it is the section, the part after it the question, both trimmed)
- PDF folder: (blank) Link to the Drive folder of report card PDFs
- Student folders: (blank) Link to the folder that holds one folder per student, for example his Class of 2028 folder
- New folder names: Last, First (or First Last): used only when the tool has to make a student folder
- Only build for counselor: (blank means every student in the questionnaire) Text matched against the Counselor column
- Include midterm comments: No
- Midterm words: midterm, mid-term, interim, progress (a term whose label contains one of these is a midterm)
- Gemini prompt: Using only the teacher comments in this document, copy word for word the six to eight sentences that say the most about this student as a learner and as a person. For each one, give the course, teacher and term. Don't paraphrase, summarize or add anything.
- AI highlights: Off (version 2; has no effect in this version)
- Cloud project ID: (blank) (version 2; set by the school's tech office)
- Cloud region: us-central1 (version 2)
- Gemini model: (blank) (version 2; set by the school's tech office)
- Stop after (seconds): 270

Column keywords work like this (the same rule as Case F): collapse runs of spaces and line breaks in the header to one space, ignore case, and look for the keyword inside the header. A keyword may list alternatives separated by " or " ("grad year or class of"): they're tried in order, and the first one that matches exactly one header is used; one that matches several stops the run. A header that equals the keyword exactly (after the same clean-up) wins over headers that only contain it, so "Counselor" is found even when a question mentions your counselor. Each keyword must match exactly one header; if a required one matches none or several, the run stops and names the keyword. Optional columns that match nothing are fine. If both a Student ID and an Email column exist, Student ID is the key; if neither exists, the run stops: "The questionnaire needs a Student ID column or an Email column so each student can be told apart. Set the keyword under Column: Student ID or Column: Email in Settings." Ignore columns whose header is blank.

# Input 1: the questionnaire tab

Row 1 is the header. One row per student. Skip rows whose name and key are both blank, and give the count. Code.gs turns every questionnaire cell into text before anything else reads it (getValues returns numbers, booleans and Dates too): Dates as yyyy-MM-dd with Utilities.formatDate in the script's time zone, everything else with String(). This rule is for questionnaire answers only; times the tool keeps for itself are milliseconds (below).

Every column that isn't an identity column (Student ID, Email, First name, Last name, Name, Preferred name, Grad year, Counselor) or a Skip column is a question. A header containing the Section separator splits into section (before) and question (after). Headers without it go in a section called "Answers". Keep sections and questions in the order they appear. When the Name column is a question (question 1, found by "full name"), it's both: it names the student and its answer still appears in the profile.

In the profile, a question is shown as its header with a trailing "*" (Naviance's required-field mark) and trailing spaces removed; its number stays.

The real questions, word for word as the Naviance form shows them (the form adds " *" after each):
  1. Full name (first, middle, last, preferred):
  2. Place of birth:
  3. Citizenship:
  4. Preferred pronouns:
  5. What language(s) do you speak at home?
  6. Your race/ethnicity:
  7. Where have you lived and for how long?
  8. Please list your sibling's name, age and school information below:
  9. Have either of your parents graduated from a four-year college? If so, where?
  10. Please list where you attended school for 9th-11th grade. Please note any repeated years ('22-'23, '23-'24, '24-'25)
  11. Why did you enroll at Pomfret?
  12. What have been the best and the most challenging parts of your high school experience?
  13. Favorite and most challenging academic areas:
  14. Which extracurricular activity is most important to you and why?
  15. What do you plan to do this upcoming summer?
  16. Which faculty at Pomfret support you?
  17. Have you considered taking a gap year after you graduate from Pomfret?
  18. What is your biggest concern or question about the college process?
  19. What colleges or universities, if any, are you thinking about? Why?
  20. Possible college major or area of study:
  21. Will your family be applying for financial aid? (one choice: Yes, No or Unknown)
  22. Please write an informal autobiography of about 350 words, telling us about you, your background, family, interests, hopes, and plans for the future. If you plan to attend college, why? Address your strengths, weaknesses, concerns, and any challenges you have faced. Feel free to include anecdotes, stories, and examples. Write openly. The goal for us is to get to know you better and for you to begin to reflect on what is important in your college search process.
The real export may name these columns differently (with or without the number, the colon or the star); that's why columns are found by keyword and questions are simply "every other column".

Names: with First name and Last name columns, use them. With only a Name column, read "Last, First Middle" when there's a comma; otherwise the first word is the first name, the last word is the last name and any words between are middle names. Text in parentheses is a preferred name. Question 1 asks for "first, middle, last, preferred" in free text, so expect "Ada Marie Applewood", "Ada Applewood (Addie)" and "Ada Marie Applewood Addie". Add the issue "Name read from one column: check it" to Problems once per run, not per student, and the Check problem "<name>: four or more words without parentheses, so the first and last name may be read wrong" for each such name. Display names exactly as typed, trimmed. For matching only, normalize: lowercase, drop text in parentheses, drop apostrophes (straight and curly, so O'Brien becomes obrien), drop commas and periods, hyphens and underscores to spaces, split into words. Each student has two short word sets, first plus last and preferred plus last, and one full set (every word of every name, middle names included). A name found in a folder or in a PDF's text matches a student when its words include one of the student's short sets and every one of its words is in the student's full set, and exactly one student matches that way. So "Applewood, Ada", "Ada Marie Applewood" and "Applewood, Addie" all match Ada Marie Applewood (Addie). A name with any word outside the student's full set doesn't match, so "Ada Applewood-Smith" never matches Ada Applewood.

Skip and list in Problems: a key used by two rows (skip both: "Two questionnaire rows share the ID S1004. Skipped both."); a row with a key but no name; a row with a name but no key. A row whose answers are all blank still gets a profile (its questionnaire section says "No answers yet.").

When Only build for counselor is set: the Counselor column is required (stop with a clear message if it's missing), and only rows whose Counselor matches (trimmed, ignoring case) are built. Every other row is "not on your list": not built, not a problem, counted in the finish message.

# Input 2: the report card PDFs

The PDF folder (a link in Settings) holds report card PDFs with whatever names they downloaded with: one PDF per term, so several per student (mostly end-of-term ones, though a midterm one may be there too). Read only PDFs directly in that folder (mime type PDF); ignore subfolders and other files, and say how many were ignored (not counting the tool's own text copies folder).

Reading a PDF. Apps Script can't read PDF text directly. Make a Google Doc copy of each PDF with the Drive advanced service (v3, declared in appsscript.json): Drive.Files.create({ name: <PDF name> + " (text)", mimeType: MimeType.GOOGLE_DOCS, parents: [<text copies folder id>] }, <the PDF's blob>, { ocrLanguage: "en", supportsAllDrives: true }), then read that Doc's text with DocumentApp. Google converts the PDF with text recognition, so the text can come back with extra line breaks, joined or split lines, stray spaces and repeated page headers or footers, and tables or columns often come out as plain lines. SundialLayout.gs must cope with that. Google says PDFs should be 2 MB or smaller to convert well: a bigger one is still converted, with the Check problem "<name> is over 2 MB, so Google may not read all of it. Check this student's profile against the PDF."

Match by file name first, and convert only the PDFs that belong to a student on the list or whose file name doesn't say whose they are. Text copies go in a folder the tool makes once inside the PDF folder, "PDF text copies (made by the Profile Builder)", so they're seen only by the people who can see the PDFs. They're kept (the tool never deletes anything). The PDFs read tab tracks each PDF, one row per PDF keyed by its link (Sundial may give every download the same name): PDF link | PDF name | PDF last updated (String(file.getLastUpdated().getTime()), milliseconds, so a PDF downloaded again the same day is noticed) | Text copy link | Student key | Student name | Layout (recognized, not recognized or empty) | Comments found | Status. A PDF is converted only when it has no row yet or its last-updated time changed; otherwise its existing text copy and its recorded student are used. A PDF with no recorded student is matched again on every run (the questionnaire may have changed), using its text copy. If a text copy can't be opened (deleted by someone), make a new one and say so.

Whose PDF is it? (Match.gs)
1. The file name: drop apostrophes, then split it into words (runs of letters and digits, lowercase). It belongs to a student if it contains exactly one student's Student ID as a whole word, or else if exactly one student's name words (either word set) all appear in it.
2. Otherwise the text: SundialLayout's findStudentName(text) must return a name that matches exactly one student.
3. Otherwise it's skipped: "report_card (3).pdf: couldn't tell whose report card this is. Skipped. Rename it to include the student's name and run again."
A PDF that matches a student who isn't on your list (Only build for counselor) is ignored without a problem. A PDF whose text copy is empty is skipped: "<name>: no text could be read from this PDF. It may be a scan; open it and check."

What's in it (SundialLayout.gs). The only file that knows the layout. Its interface, documented at the top of the file:
- findStudentName(text): the student's name as written in the PDF, or null.
- splitComments(text): a list of { term, course, teacher, comment }, or null if it doesn't recognize the layout. comment keeps the teacher's words exactly, with paragraph breaks kept as "\n\n" and line breaks inside a paragraph joined with a space.
- termOrder(term): a sortable key so terms can be shown newest first, or null if the label can't be read (unreadable labels go last, in the order found).
At the top of the file, list in a comment what we must learn from a real Sundial PDF before rewriting it: how the student's name appears; how the term, courses and teachers are labeled; how midterms are labeled; whether grades and comments sit in a table or in paragraphs, and what text recognition makes of that; what repeats on every page; the size of a typical file; and the downloaded file name.

The practice layout (what Make practice data writes, and what this PR's SundialLayout reads), one PDF per student per term, like the real downloads, each line its own paragraph:
  PRACTICE REPORT CARD: made-up student. Not from Sundial.
  Student: Applewood, Ada
  Class of 2028
  Term: Fall 2025 End of Term
  Course: English 10
  Teacher: Mr. Example
  Grade: B+
  Comment:
  <one to three paragraphs>
  (more Course blocks)
splitComments still returns the term on every item, and still handles more than one Term line in a file, in case a real download ever holds more than one term.
Terms are Fall, Winter and Spring, each with a Midterm and an End of Term report ("Winter 2026 End of Term"); a school year starting in fall Y has Fall Y, Winter Y+1 and Spring Y+1. The generator also puts a line "Practice report card · page N" after every 40 lines, the way a repeated page footer shows up in recognized text, and it must not end up in any comment. Grades are read past and never shown.

Midterms: a term whose label contains one of the Midterm words is a midterm. Its comments are left out unless Include midterm comments is Yes. Report cards come out six times a year and midterm comments are usually generic, which is why they're off by default. Counselors are told to download only end-of-term PDFs, but a midterm PDF in the folder is still read (to know whose it is) and its comments are left out, with no problem raised.

Duplicates: the same student downloaded twice, or two PDFs with the same report, give the same { term, course, teacher, comment }. Show it once. Two different comments for the same term, course and teacher are both shown, with the problem "Two different comments for <course>, <term>: both shown."

# Output: one profile Doc per student, in their own folder

Student folders (a link in Settings) is the folder holding one folder per student, like his Class of 2028 folder. For each student on the list:
- Find their folder: a direct subfolder whose name matches the student's name (the matching rule above, so "Applewood, Ada", "Ada Applewood" and "Applewood, Ada (Addie)" all match). Exactly one match: use it. More than one: skip the student ("Two folders match Ada Applewood. Skipped; rename one."). None: make one, named with New folder names, and say so in the finish message.
- The folder's other files and subfolders are never opened, changed or moved.
- The profile Doc is named "<Last>, <First>: Profile" and lives directly in that folder. A new Doc is made with DocumentApp.create and then moved into the folder with DriveApp.getFileById(id).moveTo(folder), only inside the helper placeNewDoc_.

Each Doc, top to bottom (Profile.gs builds it as a plain outline, a list of blocks { type, text, link }, and Code.gs only draws it):
- title: the student's name, First Last (with the preferred name in parentheses when it differs from the first name)
- line: "Class of 2028 · Counselor: <name>" (only the parts that exist)
- marker line: "Built by the Student Profile Builder on <date>. Everything above My notes is rebuilt each time you run it; write your own notes under My notes." The date is added by Code.gs when drawing, so the outline itself has no date.
- h1 "Questionnaire answers": an h2 per section (skip the h2 when every question is in "Answers"), then each question as a bold paragraph and its answer as a normal paragraph, exactly as written. A blank answer: "(no answer)". No questionnaire answers at all: "No answers yet."
- h1 "Teacher comments (end of term)" ("Teacher comments" when midterms are included): an h2 per term, newest first; an h3 per course, "English 11 · Mr. Example"; then the comment, one paragraph per paragraph. For a PDF whose layout wasn't recognized: an h2 "<PDF name> (shown as read; the layout wasn't recognized)" and its text as paragraphs, blank lines collapsed. At the end, a source line "From:" followed by one linked line per PDF (its name, linking to the PDF). When midterm comments were left out, a line: "Midterm comments are left out. To include them, set Include midterm comments to Yes in Settings." No PDFs: "No report card PDFs for this student in the PDF folder yet."
- h1 "Standout comments": "Not picked yet." Then: "To have Gemini suggest them, open Gemini in this Doc's side panel and paste:" followed by the Gemini prompt from Settings as its own paragraph. Then: "Check every quote against the teacher comments above before you use it."
- h1 "My notes", then one empty paragraph. The tool writes this heading only when it creates the Doc.

Use only paragraphs and headings (no tables, lists or images), so the Doc is easy to edit and the fake DocumentApp stays small. Headings use DocumentApp.ParagraphHeading.TITLE, HEADING1, HEADING2 and HEADING3; bold with editAsText().setBold(true); links with setLinkUrl. Inserted paragraphs can pick up the formatting of the paragraph next to them, so set the heading on every paragraph the tool writes (NORMAL included), and set bold to true or false and the link on each one explicitly.

# Rebuilding without duplicating

- The Profiles built tab: Student key | Student name | Doc link | Folder link | Input fingerprint | Last built | Status (created, updated, unchanged, skipped: <why>) | Problems (this student's problems from the last time they were built, one per line, as Severity: Problem. What to do). The tool finds each student's Doc through this tab.
- The input fingerprint is a SHA-256 (Code.gs hashes with Utilities.computeDigest; Profile.gs makes the stable JSON) of everything the Doc is built from: the student as parsed (name, preferred name, grad year, counselor, and the sections, questions and answers), the list of their PDFs as (link, last updated in milliseconds) sorted, the settings that change the Doc (Include midterm comments, Midterm words, Gemini prompt, the column keywords) and a BUILD_VERSION constant in Config.gs, bumped whenever the Doc's layout changes. If the fingerprint matches and the Doc still exists and isn't trashed, the student is "unchanged" and the Doc isn't opened. This keeps a rerun on 130 students fast, because unchanged students need no PDF text at all.
- When it changed: open the Doc, list its body's children as { type, heading, text }, and let Profile.gs's planRebuild(children) decide. Exactly one HEADING1 whose text is "My notes" (trimmed, ignoring case) and a marker line ("Built by the Student Profile Builder" at the start of a paragraph) above it: remove every child above My notes and insert the new outline at the top. No My notes heading, more than one, or no marker: leave the Doc alone and list it ("Ada Applewood: the profile has no My notes heading, so it wasn't updated. Add a Heading 1 called My notes, or delete the Doc to have it rebuilt.").
- No row yet, but a Doc with the profile's name is in the student's folder: if it has the marker, take it over (record it and rebuild it); if not, leave it alone and list it ("A Doc named <name> is already in the folder and wasn't made by the tool. Not changed.").
- The Doc in the row can't be opened or is trashed: make a new one and say so.
- Removing children: DocumentApp won't remove the last paragraph of a body, so always remove from above My notes (which stays), and when making a new Doc, append everything first and then remove the empty paragraph Google starts it with. Only the helpers rewriteAboveMyNotes_ and newProfileDoc_ may call removeChild.

# Version 2 groundwork (Highlights.gs, pure, not connected to anything)

In version 2 the tool will ask Gemini to pick standout comments. The design: the model never writes text that ends up in a Doc. It picks sentence IDs, and the tool copies those sentences from the original comments. So every quote is word for word by construction. This PR builds and tests the pieces with no network:
- splitSentences(comment): sentences in order, not splitting after Mr., Mrs., Ms., Dr., St., e.g., i.e., etc., initials ("A. Smith") or decimals.
- numberSentences(comments): gives each sentence of each kept comment an ID like "c3.s2" (comment 3, sentence 2), with its term, course and teacher.
- redactNames(text, student): replaces the student's first, last, preferred and full names, as whole words and possessives ("Ada's"), ignoring case, with "the student" ("the student's"). Teachers' names stay.
- buildHighlightRequest(student, comments, cfg): the request body for Gemini's generateContent, as a plain object shaped { systemInstruction: { parts: [{ text }] }, contents: [{ role: "user", parts: [{ text }] }], generationConfig }: a systemInstruction (pick the six to eight sentences that say the most about the student as a learner and as a person; answer only with JSON: a list of { "id": "c3.s2", "why": "a few words" }; never quote, rewrite or add text), contents with one user part listing every numbered, redacted sentence with its term and course, and generationConfig { temperature: 0, responseMimeType: "application/json" }. No student name, email or ID appears anywhere in it.
- modelPath(cfg): "projects/<Cloud project ID>/locations/<Cloud region>/publishers/google/models/<Gemini model>", or null with the reason when any part is blank.
- readHighlightResponse(text, numbered): parses the JSON, keeps IDs that exist, drops duplicates and unknown IDs (listed), keeps at most 8, and returns the original, unredacted sentences with their term, course and teacher.
- standoutBlocks(picks): the outline blocks version 2 would put under Standout comments (each sentence exactly as written, then "<course> · <teacher> · <term>").
AI highlights stays Off, and nothing calls these functions outside the tests in this PR. Write at the top of Highlights.gs exactly what version 2 adds: the Vertex AI advanced service in appsscript.json, one call to VertexAI.Endpoints.generateContent(request, modelPath) in a new file, the school's Cloud project in Settings, the safety test updated to allow that one file, and Mr. Gibbs's and the tech office's sign-off first.

# The menu

onOpen adds a menu named "Profile Builder" with: Check my data, Build profiles, then a separator and Make practice data (demo). Each item creates Settings if missing, does its job, writes Problems, adds a Run log row, and ends with a short plain-English message saying what it did and what to do next. Errors show a plain-English message saying what's wrong and how to fix it (no stack traces in messages; log them with console.error).

Check my data: reads Settings, the questionnaire and the PDF folder; checks both folder links open; matches PDFs to students by file name and by any text copies it already has (it converts nothing and writes nothing to Drive); finds each student's folder (reporting two matches, and counting the folders Build profiles would make); and lists every problem it can see without reading new PDFs. A new PDF whose file name doesn't say whose it is gets the Check problem "<name>: Build profiles will read the name inside this PDF." Empty and unrecognized PDFs show up only after Build profiles has read them. Finish: "Checked: N students on your list, P PDFs (M matched), F problems. Read the Problems tab, then run Build profiles."

Build profiles: 
1. Read Settings and the questionnaire; stop with a clear message on a missing tab, a missing required column or a folder link that doesn't open.
2. Read PDFs: convert new or changed ones, match each to a student, update PDFs read. 
3. For each student on the list, in questionnaire order: work out the fingerprint; skip if unchanged; otherwise read their PDFs' text, parse comments, build the outline, find or make the folder, create or rebuild the Doc, update Profiles built.
4. One failure never sinks the run: wrap each PDF and each student in try/catch, record a failure as Skipped with a plain-English reason (log the error with console.error), and carry on.
5. Time: after each PDF and each student, check the time since the run started. Past Stop after (seconds), finish that one, write everything, and end with: "Stopped early to stay under Google's 6-minute limit: built X of Y. Run Build profiles again to carry on." The next run skips what's done (unchanged PDFs aren't converted again, unchanged students aren't opened).
6. Finish: "Done: C created, U updated, S unchanged, K skipped. P PDFs read. F problems: read the Problems tab." Add "New folders made: N" when it made any, and "Not on your list: N" when Only build for counselor is set.

Problems: Severity (Stop, Skipped, Check) | Where (the student, PDF or setting) | Problem | What to do. One row per problem, plain English. It's rebuilt on every run from that run's checks plus the problems stored for students who were unchanged (the Problems column of Profiles built, one problem per line) and the status of every PDF that isn't matched (PDFs read), so a problem never disappears just because nothing changed.

Run log: Time | Menu item | Students on list | Created | Updated | Unchanged | Skipped | PDFs read | Problems | Finished or stopped early.

# Make practice data (demo)

For practice in a scratch Sheet. It refuses unless the questionnaire tab is missing or empty and both folder links in Settings are blank ("Make practice data only runs in a new, empty Sheet, so it can never mix practice files with real ones."). Then, in the same Drive folder as the Sheet, it makes "Profile Builder practice (demo)" with two folders inside, "Sundial PDFs (demo)" and "Class of 2028 (demo)", fills in the two links in Settings, writes the Questionnaire tab and the PDFs, and says what it made.

Everything comes from a seeded generator (mulberry32 with a fixed seed) that takes a student count (12 by default), identical on every run; the Node tests use the same generator, which returns plain data (rows, PDF HTML, folder names) so most of it is tested without any fakes. PDFs are made by writing simple HTML and converting it with Utilities.newBlob(html, MimeType.HTML).getAs(MimeType.PDF), so a practice run goes through the same text recognition as a real one.

- 12 made-up juniors, Class of 2028, IDs like S1001, emails at @example.org, invented names, across two counselors ("Mr. Example" and "Ms. Sample"), answering the 22 real questions above (column headers exactly as listed, without the star). Answers are invented and fit the form's limits: at most 250 characters for questions 1 to 20, one of Yes, No or Unknown for question 21, and for the autobiography anything from two sentences to about 600 words in paragraphs, like the 2-to-45-minute range. Question 1 holds each student's full name in different shapes (with a middle name, with a preferred name in parentheses, without either). The practice tab also has Student ID, First name, Last name, Email, Grad year and Counselor columns, as an export probably would. Teacher comments and the autobiography mention the same invented activities, so the profile reads as one person.
- For each student, one PDF per term in the practice layout: end-of-term reports for Fall 2025, Winter 2026, Spring 2026 and Fall 2026, plus a midterm report for two of those terms (the way a counselor might download one by mistake), 5 or 6 courses a term, comments written the way boarding school teachers write them, in full paragraphs, with the student's first name in many of them. Midterm comments are short and generic; end-of-term ones are specific.
- Student folders: 6 students already have a folder ("Last, First" for four, "First Last" for one, "Last, First (Preferred)" for one), one of them holding a Doc "Previous school transcript (demo)" that must stay untouched. The others get folders made by the tool.

Planted on purpose:
- a PDF named only "report_card (3).pdf", matched by the name inside it
- a PDF for a student who isn't in the questionnaire
- the same PDF downloaded twice under different names
- a PDF in a different made-up layout (not recognized, so shown as read)
- a PDF with no text at all
- a student with no PDFs; a student whose answers are all blank
- a name with an apostrophe, a two-word last name, and a preferred name
- two questionnaire rows sharing one ID
- two folders that both match one student
- an answer that starts with "=" and one that starts with "-"
- a non-PDF file and a subfolder in the PDF folder

Small fixtures in the tests cover anything the generator can't easily plant.

# Code layout

- apps-script/Config.gs: Settings defaults, BUILD_VERSION, and reading the Settings tab into one config object
- apps-script/Questionnaire.gs: columns, names, sections, questions, rows into students, the counselor filter
- apps-script/SundialLayout.gs: findStudentName, splitComments and termOrder, for the practice layout
- apps-script/Match.gs: name normalizing and matching, PDFs to students, folders to students
- apps-script/Profile.gs: comments kept and deduplicated, midterms, the outline, the fingerprint input, planRebuild
- apps-script/Highlights.gs: the version 2 pieces
- apps-script/PracticeData.gs: the generator and Make practice data, with its own write helper
- apps-script/Code.gs: the menu, the handlers, reading tabs, turning cells into text, Drive and Docs work, hashing, the write helpers, the time check and the messages. The only file besides PracticeData.gs that uses SpreadsheetApp, DriveApp, DocumentApp, the Drive advanced service, Utilities or Session
- apps-script/appsscript.json: V8, timezone America/New_York, the Drive advanced service (v3, userSymbol Drive), and exactly these oauthScopes: https://www.googleapis.com/auth/spreadsheets.currentonly, https://www.googleapis.com/auth/documents, https://www.googleapis.com/auth/drive, https://www.googleapis.com/auth/script.container.ui
- scripts/bundle.js: joins the .gs files in the order above into paste-into-apps-script/ProfileBuilder.gs (committed), with a header comment saying it's generated and how to paste it, and copies appsscript.json to paste-into-apps-script/appsscript.json
- scripts/demo.js: npm run demo runs Make practice data, Check my data, Build profiles, a second Build profiles, and a third after one answer changes and a note is written under My notes in one Doc, all against the fakes. It writes each profile as plain text into demo-output/ (gitignored) and prints the finish messages and the Problems tab
- test/helpers/load.js: loads the .gs files into one node:vm context in the order above (the e2e test loads the bundle instead, so the file people paste is the file that's tested)
- test/helpers/fakes.js: in-memory SpreadsheetApp (getActive, sheets, ranges, getValues, setValues that drops a leading apostrophe the way Sheets does, getUi with scripted alerts), DriveApp (files, folders, iterators, createFolder, getFileById, getFolderById, moveTo, getParents, getUrl, getLastUpdated, isTrashed, getBlob), DocumentApp (create, openById, a body made of paragraphs with headings, bold, links, insertParagraph, appendParagraph, removeChild that refuses the last paragraph, getChild, getNumChildren), the Drive advanced service (Files.create turning a fake PDF blob into a fake Doc), Utilities (newBlob, setName, getAs turning HTML into a fake PDF whose text has one line per block element, computeDigest, formatDate), Session.getScriptTimeZone, MimeType and a settable clock. Only what the code uses.
- test/questionnaire.test.js, test/layout.test.js, test/match.test.js, test/profile.test.js, test/highlights.test.js, test/practice.test.js, test/e2e.test.js, test/safety.test.js, test/bundle.test.js
- docs/spec.md (this text, unchanged), docs/decisions.md
- package.json: "test" runs node --test with the glob "test/**/*.test.js" in quotes, so Node expands it on every system; "bundle" and "demo" scripts; Node 22 or newer; no dependencies
- .github/workflows/ci.yml: npm test on every pull request (Node 22)
- .gitattributes with "* text=auto eol=lf", so the bundle test passes on Windows too

Plain-English comments in every file: what each function does and why. The team must be able to explain every file.

# Apps Script details that matter

- All .gs files share one global scope. At the top level of every file use only function declarations and var: no const, let, class, import, export or require at the top level, so Apps Script and the Node tests both see everything. Names are unique across files.
- Menu handlers can't end in an underscore. Helpers that shouldn't be run from the editor do.
- Read each tab with one getValues and write each with one setValues. Pad every row to the same width first. Never call the Spreadsheet service inside a loop over students; collect rows and write once at the end of the run (and when stopping early).
- Text that starts with =, +, - or @ is written to a cell with a leading apostrophe, so Sheets never treats a student's answer as a formula. Docs get the text as is.
- Detect a Date with Object.prototype.toString.call(value) === "[object Date]", never instanceof Date, which fails across the Node test context.
- Write plain, older-style JavaScript that Apps Script surely runs: no optional chaining (?.), no ??, no class fields, and none of Object.groupBy, .toSorted(, .findLast(, .at(, .replaceAll( or structuredClone. No Node or browser globals: require, process, Buffer, setTimeout, setInterval, TextEncoder, TextDecoder, URL, atob, btoa, performance.
- In the Node tests, the vm context gets only the JavaScript built-ins plus the fakes, so anything Apps Script lacks fails in the tests too. Compare values that come out of the context after a JSON round trip, and make fixture Dates inside the context.
- Links in Docs and tabs come from getUrl() at run time. No URL or ID is ever written in the code.
- Utilities.computeDigest returns signed bytes (-128 to 127). Turn them into hex with (b & 0xff), padded to two digits. The fake returns signed bytes too, so a mistake shows up in the tests.
- Folder links in Settings: pull the ID out of the link (the part after /folders/, up to ? or /); accept a bare ID too. A link that doesn't open stops the run: "Couldn't open the PDF folder link in Settings. Check the link, and that your account can open that folder."
- Nothing but the run's start time and the Doc's date line depends on the clock, and nothing uses Math.random. Code.gs reads time through one helper, nowMs_(), which the tests replace.

# Tests

Use node:test and node:assert, no libraries. Small hand-built fixtures for rules; the practice generator for the flow.

- questionnaire: keyword matching with spaces, line breaks and case; "or" alternatives tried in order; a missing required keyword stops and names it; a keyword matching two headers stops; neither Student ID nor Email stops; Name read from one column (with and without a comma, with a middle name, a preferred name in parentheses, and four words without parentheses); matching "Applewood, Ada" and "Applewood, Addie" to Ada Marie Applewood (Addie), and not "Ada Applewood-Smith"; the preferred-name keyword not tripping over question 4; Leave out questions; the trailing star removed; Skip columns; sections with and without the separator; blank rows skipped; a duplicate key skips both rows; the counselor filter, and a filter set without a Counselor column stopping.
- layout: findStudentName and splitComments on practice-layout text, including the messy shapes text recognition produces (extra blank lines, a line split in two, the page footer between paragraphs, stray spaces); several terms and courses; multi-paragraph comments; the banner and grade lines left out; termOrder newest first; splitComments returns null on the other made-up layout.
- match: name normalizing; "Last, First", "First Last" and a preferred name; a near-miss name that must not match; PDF by ID in the file name, by name in the file name, by name in the text, and each skip case; folder matching with one, none and two matches.
- profile: midterms left out and included; duplicates shown once; two different comments both shown with a problem; terms newest first; the outline for no PDFs, blank answers, an unrecognized layout and an empty PDF; the outline JSON identical on two runs; the fingerprint input changing when an answer, a PDF's last-updated time or a setting changes, and not otherwise; planRebuild for one My notes with a marker, none, two, a Heading 2 My notes, and no marker.
- highlights: sentence splitting with titles, initials, decimals and quotes; redaction of first, last, preferred and full names and possessives, ignoring case, leaving teachers' names and words that only contain a name ("Adam" isn't "Ada"); no name, email or ID anywhere in the request (serialize it and search); modelPath with and without blanks; a response with unknown, duplicate and too many IDs; the returned sentences equal the original text exactly.
- practice: the generator is identical on two runs; every planted case is there; no email outside @example.org.
- e2e, against the fakes, loading the bundle: Make practice data; Check my data lists the planted questionnaire, folder and file-name problems and writes nothing to Drive; Build profiles creates one Doc per student in the right folder, makes the missing folders, skips the planted cases with the right Problems rows, and leaves "Previous school transcript (demo)" untouched; a second run reports every student unchanged and converts no PDF; after one answer changes and a line is written under My notes in that student's Doc, the next run reports 1 updated, the rest unchanged, and the note is still there; a Doc missing its My notes heading is left alone and listed; with the clock forced past Stop after, a run stops early and the next run finishes the rest; a Date, a number and a boolean in questionnaire cells come out as text; Make practice data refuses in a Sheet whose questionnaire tab has data; writeTab_("Questionnaire") and upsertRows_("Settings", ...) both throw; a second Build profiles still lists every problem from the first, including those of unchanged students; a PDF downloaded again with the same name is noticed; the whole flow on 130 generated students takes under 5 seconds in Node.
- safety: reads every .gs file, strips comments, and fails, naming the file and line, if it finds UrlFetchApp, fetch(, VertexAI, GmailApp, MailApp, ScriptApp, FormApp, CalendarApp, PropertiesService, http://, https://, eval( as a whole word, new Function, any sharing or deleting call from safety rules 4 and 5 (with the one setName exception in rule 5), the Node and browser globals in the forms that use them (require(, process., Buffer., setTimeout(, setInterval(, new TextEncoder, new TextDecoder, new URL(, atob(, btoa(, performance.), so a word like "process" in a practice comment doesn't trip it, the newer methods listed under Apps Script details, SpreadsheetApp, DriveApp, DocumentApp, Drive.Files, Utilities. or Session. outside Code.gs and PracticeData.gs, a sheet write call (.setValue(, .setValues(, .appendRow(, .clear(, .clearContents(, .deleteRow(, .deleteRows(, .insertSheet(, .deleteSheet() outside the write helpers, .moveTo( outside placeNewDoc_ and the practice helper, .removeChild( outside rewriteAboveMyNotes_ and newProfileDoc_, or .createFolder( outside the folder helpers and the practice helper. The per-file and per-function exceptions are checked on the .gs files. The bundle is checked only for the calls banned everywhere, since the bundle test already proves it's exactly the .gs files joined. It reads appsscript.json and fails on any scope other than the four listed, any advanced service other than Drive, and any urlFetchWhitelist, webapp, executionApi or addOns entry. It scans every tracked file (git ls-files) for the school's email domain and for Google Docs or Drive links; build those patterns from pieces ("@" + "pomfret.org", "docs." + "google.com", "drive." + "google.com") so neither the test nor this spec flags itself. Each failure says in plain English why it matters ("The tool must never share a file; counseling records stay private.", "The tool must never send student data anywhere.").
- bundle: the committed bundle and manifest match what npm run bundle would write (line endings normalized).

# Milestones

Do them in order. After each: npm test passes, commit with a plain-English message, push the branch, and tick it in docs/decisions.md.

1. Context. Replace .cursor/rules/case-e-college-counseling.mdc (keep alwaysApply: true) with the current picture: client Mr. Wolanin, Senior Associate Director of College Counseling, with Mr. Gibbs and the other counselors to see it before anything changes for them; Case Lead James Lake; team as in the README; status "building the Student Profile Builder"; the decisions (the counselor writes every letter, the tool only gathers and organizes; end-of-term comments only by default; every junior, each counselor building their own; AI only in version 2, through the school's own account, after sign-off); the safety rules; "the full spec is docs/spec.md". In AGENTS.md, rewrite the project sections to match (stack, deliverable, boundaries, setup), delete the Source disagreements section, and keep the club-wide rules as they are. In the README's top table, add Cayden Auyang at the front of Developers, replace the Club lead row with "Case Lead | James Lake", and set Status to "Building the Student Profile Builder". Make sure docs/spec.md holds this text and commit it unchanged. Create docs/decisions.md with the milestone checklist, a "Calls I made" list, and a copy of the Done checklist. Add package.json, the CI workflow, .gitattributes, a first smoke test, and to .gitignore: demo-output/, *.pdf, *.xlsx, *.csv, *.zip and real-data/, so a real download dropped in by mistake isn't committed. In .github/pull_request_template.md, rename "Screenshots (if the UI changed)" to "Screenshots (practice data only)". Don't edit .github/CODEOWNERS.
2. Config.gs, Questionnaire.gs and Match.gs, with their tests.
3. SundialLayout.gs and the practice generator's PDF text, with the layout tests.
4. Profile.gs, with its tests.
5. Highlights.gs, with its tests.
6. Code.gs, appsscript.json, the fakes, Check my data and Build profiles, with tests.
7. Make practice data in PracticeData.gs, with the practice tests.
8. scripts/bundle.js, scripts/demo.js, and the e2e, safety and bundle tests. Run npm run demo and read the profiles in demo-output/ the way Mr. Wolanin would: is everything he'd want before writing a letter there, in an order he'd read it, with nothing rewritten? Fix anything that looks wrong.
9. README, then the Done checklist, then the pull request.

The README covers: the top table; The problem; Goal; Stack (Google Sheets, Docs and Drive with Apps Script; no AI and no network in this version); How it works (one short paragraph per menu item and one on the profile Doc); Try it (below); Real use (below); Student data; Version 2 (one paragraph: what it adds, that it needs the school's own Cloud account and sign-off, and that nothing in this version calls any AI); Repository layout; Definition of done.

Try it, on practice data, in your own school account: make a new, empty Google Sheet; Extensions > Apps Script; delete what's in Code.gs and paste the whole of paste-into-apps-script/ProfileBuilder.gs; Project Settings > tick "Show appsscript.json manifest file in editor", open appsscript.json and replace it with paste-into-apps-script/appsscript.json; save; reload the Sheet; Profile Builder > Make practice data (demo). The first run asks for permission: Review permissions, pick your account, Advanced, Go to the project (unsafe), Allow. Say plainly why it asks for Drive and Docs: to read the PDFs, make the text copies, find student folders and write the profile Docs; it never shares, deletes or moves the counselor's files. Then Check my data, Build profiles, open two profiles, write a line under My notes in one, change one answer in the Questionnaire tab, Build profiles again (1 updated, the rest unchanged, the note still there).

Real use, for a counselor, in their own account: make a copy of the Sheet (or paste the script into a new one the same way); import the questionnaire export as a tab (File > Import > Insert new sheet) and put its name in Settings; check the column keywords; download report card PDFs from Sundial into one Drive folder and paste its link into Settings; paste the link of the folder holding the student folders; set Only build for counselor if the questionnaire covers other counselors' students; Check my data; Build profiles; run it again whenever new PDFs or answers come in. Add: the club never needs access to your Drive and never sees real files; if something goes wrong, describe it to the club with made-up names; never paste a real report card or answer into an AI chat.

Definition of done (Phase 1), for the README: Build profiles turns the practice data into one correct profile per student in the right folders, a rerun changes nothing it shouldn't and never touches My notes, every problem is listed in plain English, npm test passes in CI including the safety test, and a club member can demo it in five minutes. The first real run, in a counselor's own account, waits for the real Sundial layout and the counselor's go-ahead.

# Done checklist

Check each one yourself before you stop, and fix anything that fails:
- npm test passes locally, and every test file above exists.
- npm run demo runs with no errors. Every row in its Problems tab is one you planted on purpose. Each profile in demo-output/ reads well as a whole, and its comments are word for word what the generator wrote.
- A second Build profiles on the same data reports every student unchanged and converts no PDF.
- paste-into-apps-script/ProfileBuilder.gs and paste-into-apps-script/appsscript.json are up to date.
- No real student data, links or IDs anywhere in the branch. Practice emails end in @example.org.
- No TODO, FIXME or placeholder logic in apps-script/.
- docs/spec.md is this text, unchanged. docs/decisions.md lists every call you made. The README, AGENTS.md and the Cursor rule agree with both.
- The PR is open into main, titled "Student Profile Builder (practice data)", with the template filled in, and not merged. If gh isn't logged in, the branch is pushed and you have the compare link. If pushing failed, everything is committed locally and you say so.

# When you stop

Plain English, short:
1. The pull request link (or the compare link), what's in it, the npm test summary line, and whether every push worked.
2. The finish messages and the Problems tab from npm run demo, and one profile from demo-output/ in full (practice data only).
3. A 10-minute check in Google Sheets on practice data, step by step, with what the person should see at each step. Say clearly that you couldn't run the Apps Script part yourself, so this check is the first time it runs for real.
4. Every call you made that the team or Mr. Wolanin should check (from docs/decisions.md).
5. What would be hard to change once we see a real Sundial PDF, and what SundialLayout.gs needs to know about it.
