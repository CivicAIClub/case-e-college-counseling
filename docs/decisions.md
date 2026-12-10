# Decisions

`docs/spec.md` is the spec and is never rewritten. This file records the calls made while building it. Where the two differ, this file wins, except that the safety rules and the safety test always win over both.

## Milestones

- [x] 1. Context: Cursor rule, AGENTS.md, README table, docs/spec.md, this file, package.json, CI, .gitattributes, .gitignore, smoke test, PR template heading.
- [x] 2. Config.gs, Questionnaire.gs and Match.gs, with their tests.
- [x] 3. SundialLayout.gs and the practice generator's PDF text, with the layout tests.
- [x] 4. Profile.gs, with its tests.
- [x] 5. Highlights.gs, with its tests.
- [ ] 6. Code.gs, appsscript.json, the fakes, Check my data and Build profiles, with tests.
- [ ] 7. Make practice data in PracticeData.gs, with the practice tests.
- [ ] 8. scripts/bundle.js, scripts/demo.js, and the e2e, safety and bundle tests; demo read through.
- [ ] 9. README, the Done checklist, the pull request.

## Calls I made

### Setup and repo
- The folder the job started in held only `spec.md`, so the repo was cloned into a subfolder `case-e-college-counseling/` (spec setup step 1, "any other folder"). `spec.md` was copied into `docs/spec.md` byte for byte.
- `gh` (GitHub CLI) isn't installed on the machine that built this, so the pull request can't be opened from here; the branch is pushed and the compare link is given instead.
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

## Done checklist (copied from the spec)

- [ ] npm test passes locally, and every test file above exists.
- [ ] npm run demo runs with no errors. Every row in its Problems tab is one you planted on purpose. Each profile in demo-output/ reads well as a whole, and its comments are word for word what the generator wrote.
- [ ] A second Build profiles on the same data reports every student unchanged and converts no PDF.
- [ ] paste-into-apps-script/ProfileBuilder.gs and paste-into-apps-script/appsscript.json are up to date.
- [ ] No real student data, links or IDs anywhere in the branch. Practice emails end in @example.org.
- [ ] No TODO, FIXME or placeholder logic in apps-script/.
- [ ] docs/spec.md is this text, unchanged. docs/decisions.md lists every call you made. The README, AGENTS.md and the Cursor rule agree with both.
- [ ] The PR is open into main, titled "Student Profile Builder (practice data)", with the template filled in, and not merged. If gh isn't logged in, the branch is pushed and you have the compare link. If pushing failed, everything is committed locally and you say so.
