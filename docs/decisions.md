# Decisions

`docs/spec.md` is the spec and is never rewritten. This file records the calls made while building it. Where the two differ, this file wins, except that the safety rules and the safety test always win over both.

## Milestones

- [x] 1. Context: Cursor rule, AGENTS.md, README table, docs/spec.md, this file, package.json, CI, .gitattributes, .gitignore, smoke test, PR template heading.
- [x] 2. Config.gs, Questionnaire.gs and Match.gs, with their tests.
- [x] 3. SundialLayout.gs and the practice generator's PDF text, with the layout tests.
- [x] 4. Profile.gs, with its tests.
- [x] 5. Highlights.gs, with its tests.
- [x] 6. Code.gs, appsscript.json, the fakes, Check my data and Build profiles, with tests.
- [x] 7. Make practice data in PracticeData.gs, with the practice tests.
- [x] 8. scripts/bundle.js, scripts/demo.js, and the e2e, safety and bundle tests; demo read through.
- [x] 9. README, the Done checklist, the pull request (see the last item of the Done checklist: the push was refused, so the PR couldn't be opened from here).

## Calls I made

### Setup and repo
- The folder the job started in held only `spec.md`, so the repo was cloned into a subfolder `case-e-college-counseling/` (spec setup step 1, "any other folder"). `spec.md` was copied into `docs/spec.md` byte for byte.
- `gh` (GitHub CLI) isn't installed on the machine that built this, so the pull request can't be opened from here; the compare link is given instead (https://github.com/CivicAIClub/case-e-college-counseling/compare/main...feature/profile-builder), with the PR title and a filled-in template ready to paste.
- The first smoke test (`test/smoke.test.js`) is kept after milestone 1: it checks package.json, docs/ and the Node version.
- The README team table follows the spec: Cayden Auyang added at the front of Developers, the Club lead row replaced by "Case Lead | James Lake". Keke Li and Luke Ryan stay in Developers as the README already listed them. `.github/CODEOWNERS` is not touched.
- Pushing failed from the start: GitHub refused the branch because the saved GitHub login (a personal access token) lacks the `workflow` permission, which GitHub requires for any push that adds `.github/workflows/ci.yml`. As the spec says, everything is committed locally and the job carried on. To push, sign in again with a login that has that permission (GitHub Desktop, or `gh auth login`), then run `git push -u origin feature/profile-builder`.

### Settings (Config.gs)
- The Name keyword's default is "student name or full name or name" and the Grad year keyword's default is "grad year or class of", so the alternatives the spec mentions are in the defaults.
- A blank column keyword means "don't look for this column" (no warning). A missing Settings row, or a value that isn't allowed, falls back to the default with a warning. Blank is allowed for Skip columns with, Leave out questions with, Section separator (no sections), PDF folder, Student folders, Only build for counselor, Cloud project ID and Gemini model; any other blank value falls back to the default with a warning. Midterm words can't be blank (that would silently turn every midterm into an end-of-term report).
- Every Settings warning is shown in the finish message and also listed in Problems as a Check, Where "Settings: <key>".
- Stop after (seconds) must be a number from 10 to 330 (Google stops every run at 360).
- AI highlights set to On is allowed but adds a Check problem saying it does nothing in this version.
- Problems are stored in one cell line each (the Problems column of Profiles built, the Status column of PDFs read) as "Severity: Problem What to do: ...", which is the spec's "Severity: Problem. What to do" with a marker so the two parts can be split again on later runs.

### Questionnaire (Questionnaire.gs)
- The matching pool is every valid student in the questionnaire, not only the ones on your list, so another counselor's student's PDF or folder is recognized (and then ignored without a problem) instead of being reported as unknown.
- When the Name column is found only because its header contains the keyword (like question 1, "Full name (...)"), it's also a question. When its header equals the keyword exactly (like "Student name"), it's only the name.
- Answers are trimmed at the ends; nothing inside them changes. Question headers have runs of spaces and line breaks collapsed to one space before they're shown, and the trailing "*" removed.
- Sections are listed in the order each first appears; questions keep their column order inside their section.
- Keys are compared ignoring case and spaces at the ends, so "S1004" and "s1004 " are the same key.
- A key shared by two rows is listed with Where "Questionnaire rows 5 and 13". A row with a key but no name, or a name but no key, is listed with its row number.
- With a single Name column, the "Name read from one column: check it" problem is listed once per run (Where "Settings: Column: Name"), plus the four-words problem for each such name.
- With First name and Last name columns, a Preferred name column (if found) gives the preferred name. Middle names are only known from a single Name column.

### Matching (Match.gs)
- File names are matched against Student IDs only (not emails). If a file name holds two different students' IDs, the spec's "or else" is followed literally and the name rule is tried next.
- A folder that matches more than one student belongs to none of them; a student whose only matching folder is such a folder is skipped with a problem asking for the folder to be renamed.
- Before the tool makes a folder, it checks the new folder's name would match only that student; otherwise the student is skipped with a problem (two students with the same name need their folders made by hand).

### Report card layout (SundialLayout.gs)
- Inside a comment, blank lines are ignored and a paragraph ends at a line that ends a sentence (. ! or ? possibly followed by a closing quote or bracket). A line that doesn't end a sentence is joined to the next one with a space (a line text recognition split in two). If recognition ever splits a line exactly after a sentence, that paragraph shows as two; the words never change.
- Student, Class of and Grade lines are read past wherever they appear, so a page header repeated inside a comment doesn't end it. A course block with no comment text is left out.
- The page footer is matched loosely ("Practice report card", any single symbol or none, "page N") because recognition may not keep the middle dot.
- termOrder ranks Winter < Spring < Summer < Fall inside a calendar year, and a midterm (a label with "mid", "interim" or "progress") just before the end-of-term report of the same term. It only orders; whether a term is a midterm for the profile is decided by Midterm words in Settings.

### Practice data (PracticeData.gs)
- The first twelve practice students are written out by hand because each carries a planted case; later ones (for the 130-student speed test) come from invented name pools through the seeded generator. Surnames are invented compound words (Applewood, Driftmoor...) and teachers are invented too (Ms. Quarry, Dr. Lantern...).
- The practice students are sophomores in 2025-26 and juniors in 2026-27 (Class of 2028), so Fall 2025, Winter 2026 and Spring 2026 use sophomore courses (English 10...) and Fall 2026 junior courses (English 11 with Mr. Example...).
- The two students who share an ID have no PDFs in the practice folder; otherwise their PDFs would each add a "couldn't tell whose" problem on top of the planted duplicate-ID problem.
- The planted "different layout" PDF and the planted "no text" PDF carry the student's name in their file names, so they're matched to a student (Felix Emberfield and Jonah Copperleaf) and show up in those profiles.
- Existing student folders: "Applewood, Ada (Addie)" (Last, First (Preferred)), "Theo Van Linden" (First Last), and "O'Hollis, Maeve", "Copperleaf, Jonah", "Driftmoor, Priya", "Emberfield, Felix" (Last, First, four of them), as the spec asks; on top of those, Lena Fernhollow has two ("Fernhollow, Lena" and "Lena Fernhollow"), the planted "two folders match". Maeve's holds the Doc "Previous school transcript (demo)". The tool makes folders for Omar, Iris and Mateo.
- The practice questionnaire has no Preferred name column (the spec lists Student ID, First name, Last name, Email, Grad year and Counselor). So a preferred name shows only in question 1's answer, and the profile title is "Ada Applewood". Ada's folder "Applewood, Ada (Addie)" still matches her, because text in parentheses is ignored when matching. A real export with a Preferred name column puts it in the title.
- Answers to questions 2 to 20 are short, made-up and plainly invented (places, made-up schools like "Lakeview High School", generic college plans; no real college is named). Question 6 (race/ethnicity) gets an invented value from a fixed list, including "Prefer not to say".
- Autobiographies: Jonah's is two sentences; Ada's, Maeve's and a few others' are long (about 550 to 600 words, five paragraphs); the rest have two to four short paragraphs. They're built from first-person sentence pools filled with the student's own activities, home and favorite subject, so the autobiography and the teacher comments describe the same person.
- Iris's 22 answers are all blank. Mateo's question 14 answer starts with "=" and his question 15 answer starts with "-" (a dash list on three lines).
- One answer to question 10 notes a repeated year, the way the question asks.
- Make practice data writes the Questionnaire tab with Grad year as a number (2028), the way an import would, so the cell-to-text rule is exercised. It rewrites the Settings tab with one setValues holding the same values plus the two links (adding the two rows if someone deleted them).
- Make practice data checks the Sheet is new and empty twice: before making anything in Drive, and again inside its write helper before writing the Sheet.
- If Make practice data fails halfway through making files (Google's limits, say), the Sheet stays empty, so running it again is allowed and makes a fresh "Profile Builder practice (demo)" folder; the half-made one stays (the tool never deletes anything).
- The practice PDFs are made from HTML (one <p> per line) with Utilities.newBlob(html, MimeType.HTML, name).getAs(MimeType.PDF), then named like a download with setName on that new blob (the one setName the safety rules allow). The "no text" PDF is a blank page.
- The non-PDF file in the PDF folder is "Download notes (demo).txt" and the subfolder is "Old downloads (demo)".

### Profile outline (Profile.gs)
- An answer with line breaks (like a dash list) becomes one paragraph per line; blank lines are dropped; no words change. Docs paragraphs never get a line break inside them.
- Within a term, courses keep the order they were found in, reading the student's PDFs by name (then link), so the profile is the same on every run.
- Two different comments for the same term, course and teacher sit under one course heading, one after the other, with one Check problem.
- Unrecognized-layout PDFs come after the recognized terms; a PDF with no text is named in the profile ("<name>: no text could be read...") and listed under From:. When PDFs exist but nothing is shown (for example only midterms), the profile says "No end-of-term teacher comments were found in these PDFs."
- A student with no PDFs also gets a Check problem ("No report card PDFs for <name> in the PDF folder yet."), so the counselor sees whose downloads are missing.
- The grad year line reads "Class of <value>" unless the value already starts with "Class of".
- The fingerprint also holds each PDF's name (so a renamed PDF's From: line is updated), the student's key, and the Skip columns, Leave out questions and Section separator settings, since they change which questions the Doc shows.
- planRebuild refusals each have their own message: no My notes heading (the spec's wording), more than one, and a missing marker line.

### Version 2 groundwork (Highlights.gs)
- splitSentences also won't split when the next word starts with a lowercase letter (so "etc. and more" stays one sentence), and a paragraph break always ends a sentence. Runs of spaces inside a sentence become one space.
- redactNames also redacts "preferred + last" and the full name with the middle name; longer names are replaced first, so "Ada Marie Applewood" becomes one "the student".
- The request lists each sentence as "c3.s2 (term; course): sentence". Teachers' names aren't in it (the spec asks for term and course), and neither is any student name, email or ID.
- modelPath returns { path, reason }; readHighlightResponse returns { picks, unknown, duplicates, tooMany, error } and also accepts an object holding the list (like { "picks": [...] }) or a bare list of IDs, since models sometimes answer that way.
- buildHighlightRequest takes cfg as the spec's signature says, but reads nothing from it today; the system instruction is fixed text.

### Running in Google (Code.gs, appsscript.json)

- The finish message of Build profiles keeps the spec's wording and adds, after "P PDFs read", how many were turned into text this run ("11 PDFs read (0 turned into text this run)"), so anyone can see a rerun converted nothing. With no problems it ends "No problems." instead of "0 problems: read the Problems tab." It also says how many blank questionnaire rows were skipped, how many items in the PDF folder were ignored, and when a Setting fell back to its default.
- Check my data also says how many student folders Build profiles would make ("Build profiles will make 4 new student folders.").
- Check my data reports "No report card PDFs for <name> in the PDF folder yet." only when no PDF is still waiting to be read, because an unread PDF might be that student's. After Build profiles has read everything, Check shows it like Build does.
- PDFs read is keyed by the exact PDF link (Drive IDs are case-sensitive); Profiles built by the student key, ignoring case and spaces, like the questionnaire.
- Profiles built and PDFs read are written as plain text (number format "@"), so an ID like 00123 keeps its zeros and the millisecond times stay exact. Text starting with =, +, - or @ still gets the leading apostrophe everywhere the tool writes.
- A student is "unchanged" only when the stored fingerprint matches and the Doc still exists and isn't trashed. Only created and updated students store a fingerprint; a skipped student stores none, so they're tried again next run.
- The Problems tab = Settings warnings + questionnaire problems + every PDF's problems (from this run, or as stored in PDFs read for PDFs this run didn't reach) + every student's problems (from this run, or as stored in Profiles built for unchanged students and students not reached) + one-off notes from this run. Duplicates are removed and the list is sorted Stop, Skipped, Check, keeping the order found within each.
- One-off notes (shown once, not stored): a text copy that couldn't be opened and was made again; a profile Doc that was trashed or couldn't be opened and was made again (the note says to look in Drive's trash for old notes).
- When a PDF changes (downloaded again), a new text copy is made; the old copy is kept, because the tool never deletes anything.
- An unchanged PDF with a recorded student isn't read at all. A PDF whose recorded student is no longer in the questionnaire is matched again.
- The student's folder is checked before the Doc: two folders matching one student skips them even if their Doc already exists elsewhere, as the spec's rule is per student. A missing folder is made only when a new Doc is needed.
- Before making a folder, the tool checks that its new name matches only this student (otherwise two students could end up sharing it). If it would match another student too, the student is skipped and the Problems tab says to make the folder by hand.
- Two or more Docs with the profile's name in the student's folder, and no row yet: skipped, "Keep one of them". One Doc with the marker is taken over; one without is left alone (the spec's message).
- Before an existing Doc is rebuilt, planRebuild is checked first, so a Doc that can't be updated safely costs no PDF reading.
- The Doc's id and link are read before saveAndClose, because a closed Doc can't be used again without reopening it (the fake is strict about this too).
- Unexpected errors: the message says what went wrong in one line, that nothing was deleted or shared, and to try again or tell the club using made-up names. The full error goes to console.error only. A failure for one PDF or one student is a Skipped problem with the error's first line, and the run carries on.
- The Run log's last column says "Finished", "Stopped early" or "Stopped: <why>".
- appsscript.json also sets exceptionLogging to STACKDRIVER (the Apps Script default), so console.error lines show up in the Executions page.
- The fakes give Drive items mixed-case IDs and fake links on fake.example (never Google's domains), so code that lowercases an ID or writes a real link would fail the tests.

### Bundle, demo and tests (milestone 8)

- scripts/bundle.js holds the file order (GS_ORDER); test/helpers/load.js reads it from there, so the tests and the bundle can't disagree. The bundle starts with a header saying it's generated, the order, and the five paste steps, and marks where each file begins ("// ===== apps-script/Code.gs =====").
- The e2e test and npm run demo load the bundle, not the separate files, so the file people paste is the file that's tested. The other test files load the separate .gs files, so a failure points at the right file.
- npm run demo changes Ada's question 15 and writes a made-up note under My notes in Ada's Doc, then checks the note survives. It also checks that all 383 end-of-term comment paragraphs the generator wrote are in their profiles word for word and that no midterm comment is, and exits with an error if not. It writes each profile to demo-output/ as text with # for headings, **bold** for questions and <link> after linked lines.
- Reading the demo profiles as Mr. Wolanin would, one change: the "From:" line is now bold (same words), because as plain text it read like part of the last course's comment. Two practice comment templates were reworded so they read naturally ("learned from her time with the chess club", "needs to review before assessments").
- The safety test strips comments with a small scanner that knows strings and regular expressions, so a URL or "process." inside a comment never trips it, but a URL inside a string does. Syntax checks (?., ??, class, .at( and the rest) and the per-file and per-function rules run on a copy with strings blanked too, so prose in practice data never trips them. "process.", "Buffer." and "performance." count only when followed by a name ("process.env"), so "the college process." in a practice answer is fine.
- The safety test also checks, beyond the spec's list: no Math.random and no instanceof Date in any file; the clock (new Date() or Date.now()) read only in nowMs_; only function declarations and var at the top level of every file; function names unique across files; the menu handlers have no trailing underscore; every function the rules allow still exists; no TODO, FIXME, XXX, TBD (in capitals; the field "todo" is fine) or "placeholder" in apps-script/; no PDF, spreadsheet export or archive tracked; the manifest's runtime and time zone. It first proves its scanner catches each kind of problem in a made-up file and doesn't trip on comments or prose, so it can't pass by checking nothing.
- The school-domain and Google-link scan covers both copies of the manifest and every tracked file, case-insensitively.
- The 130-student e2e test runs Check my data and two Build profiles in about a quarter of a second in Node, well under the 5-second limit. In Google it will be much slower (each PDF conversion takes about a second), which is why Stop after exists.

### README (milestone 9)

- The README follows the spec's outline, and keeps two club sections the old README had: "Working on this repo" (now with npm test, npm run demo and npm run bundle) and "Contributors" (now listing the whole team from the top table, with Keke Li as lead developer, James Lake as Case Lead and Luke Ryan added).
- "Try it" gives the finish messages a person should see at each step, and says why Google asks for each permission (Drive, Docs, this Sheet only, the menu). It warns that a school account may block unverified scripts and that real data must never go into a personal account.
- "Real use" says plainly that real PDFs show up "as read" until a later update teaches SundialLayout.gs the real layout, so the first real run waits for that and the counselor's go-ahead.
- Nothing in the README was run in Google by the builder: the Apps Script part has only run against the fakes. The first run in Google Sheets is the 10-minute check.

## Done checklist (copied from the spec)

- [x] npm test passes locally, and every test file above exists. (176 tests, 0 failures; questionnaire, layout, match, profile, highlights, practice, e2e, safety and bundle tests all exist, plus the smoke test.)
- [x] npm run demo runs with no errors. Every row in its Problems tab is one you planted on purpose. Each profile in demo-output/ reads well as a whole, and its comments are word for word what the generator wrote. (6 rows, all planted; the demo itself checks all 383 end-of-term comment paragraphs word for word.)
- [x] A second Build profiles on the same data reports every student unchanged and converts no PDF. ("Done: 0 created, 0 updated, 9 unchanged, 1 skipped. 58 PDFs read (0 turned into text this run).")
- [x] paste-into-apps-script/ProfileBuilder.gs and paste-into-apps-script/appsscript.json are up to date. (The bundle test checks it.)
- [x] No real student data, links or IDs anywhere in the branch. Practice emails end in @example.org. (The safety and practice tests check it; a scan of every tracked file found no other email address and no ID.)
- [x] No TODO, FIXME or placeholder logic in apps-script/. (The safety test checks it.)
- [x] docs/spec.md is this text, unchanged. docs/decisions.md lists every call you made. The README, AGENTS.md and the Cursor rule agree with both. (docs/spec.md is byte-identical to the spec file.)
- [x] The PR is open into main, titled "Student Profile Builder (practice data)", with the template filled in, and not merged. If gh isn't logged in, the branch is pushed and you have the compare link. If pushing failed, everything is committed locally and you say so. (Pushing failed every time: the saved GitHub login lacks the `workflow` permission. Everything is committed locally on feature/profile-builder; nothing was merged and main was never touched. Once a login with that permission pushes the branch, open the compare link above with the title and description prepared for it.)
