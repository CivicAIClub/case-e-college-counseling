# Case E: College Counseling

| | |
|---|---|
| **Client** | Mr. Wolanin, Senior Associate Director of College Counseling, Pomfret School |
| **Developers** | Cayden Auyang, James Tian, James Lake, Alex Tong, Erin Park, Claire Desrosiers, Mason Gordon, Keke Li (lead developer), Luke Ryan |
| **Case Lead** | James Lake |
| **Status** | 🟡 Building the Student Profile Builder |

The Student Profile Builder is a Google Apps Script in a Google Sheet. For every junior on a counselor's list, it puts one profile Doc in that student's Drive folder, with their questionnaire answers and every end-of-term teacher comment from their report cards. The counselor still writes every letter. The full spec is [`docs/spec.md`](docs/spec.md); calls made while building it are in [`docs/decisions.md`](docs/decisions.md).

## The problem

Mr. Wolanin writes about 40 college recommendation letters a year. For each one he opens the student's report cards in Sundial (the school's report card system), reads the teacher comments, and copies the lines that stand out into a Google Doc. He adds lines from the student's junior questionnaire (often the autobiography at the end), his own notes and sometimes parent input, and then writes the letter himself. Gathering all of that by hand, student by student, takes hours, and four counselors do it for the whole junior class (about 130 students).

Nobody at Pomfret has Sundial API access, but a counselor can download a student's report card as a PDF, one term at a time. Juniors fill out the questionnaire in Naviance in the fall.

## Goal

A counselor downloads each student's end-of-term report cards into one Drive folder, imports the questionnaire into the Sheet, and clicks **Profile Builder > Build profiles**. The tool builds one profile Doc per student, in that student's own folder. Running it again brings each Doc up to date, with nothing duplicated and the counselor's notes untouched.

Decisions so far:

- The counselor writes every letter. The tool only gathers and organizes; it never drafts, summarizes or rewrites anything.
- End-of-term comments only by default (midterm comments are usually generic). They can be turned on in Settings.
- Every junior, with each counselor building their own counselees in their own Drive, from their own copy of the Sheet.
- No AI in this version. Version 2 may ask Gemini to suggest standout comments, only through the school's own Google Cloud account and after Mr. Gibbs's and the tech office's sign-off.
- Adaptive questions come later, only after the counselors approve.

## Stack

- Google Sheets, Docs and Drive with Apps Script (V8). The Sheet is the control panel; the script lives in it.
- No AI, no model calls and no network in this version. The same input gives the same Docs every time.
- Source code in `apps-script/`, one `.gs` file per job. `npm run bundle` joins them into one file to paste into Apps Script.
- Tests in Node 22 or newer with `node:test`, against in-memory fakes of the Google services. No dependencies.

## How it works

The Sheet gets a **Profile Builder** menu with three items. Each one makes a Settings tab the first time, writes what it found to a Problems tab (one row per problem, in plain English, with what to do), adds a row to the Run log, and ends with a short message saying what it did and what to do next.

**Check my data** reads Settings, the questionnaire tab and the PDF folder, checks that both folder links open, matches PDFs to students by file name, finds each student's folder, and lists every problem it can see. It changes nothing in Drive, so it's safe to run any time.

**Build profiles** reads each new or changed PDF (Google makes a text copy of it, kept in a "PDF text copies" folder inside the PDF folder), works out whose report card it is (by the file name, or else by the name inside it), and then, student by student, builds or updates their profile Doc. A student whose answers and PDFs haven't changed is skipped without opening their Doc, so a rerun on the whole class is quick. If a student folder is missing, it makes one. Anything it can't be sure about (a PDF that could be two students', two folders that match one student) is skipped and listed in Problems; it never guesses. Before Google's 6-minute limit it stops and asks you to run it again; the next run carries on where it left off.

**Make practice data (demo)** only runs in a new, empty Sheet. It makes 12 made-up juniors, their report card PDFs and some student folders next to the Sheet, so anyone can try the tool without real data.

**The profile Doc** is named "Last, First: Profile" and sits in the student's folder. Top to bottom: the student's name, class and counselor; a line saying when it was built; the questionnaire answers, exactly as written; the end-of-term teacher comments, newest term first, one heading per course and teacher, each comment word for word, with links to the PDFs they came from; a Standout comments section with a prompt to paste into Gemini in the Doc's side panel, if the counselor wants suggestions; and **My notes**. Everything above My notes is rebuilt on each run; My notes and everything under it is never touched.

## Try it

On practice data, in your own school Google account. About ten minutes.

1. Make a new, empty Google Sheet.
2. **Extensions > Apps Script**. Delete what's in `Code.gs` and paste the whole of [`paste-into-apps-script/ProfileBuilder.gs`](paste-into-apps-script/ProfileBuilder.gs).
3. Click **Project Settings** (the gear) and tick **Show "appsscript.json" manifest file in editor**. Back in the editor, open `appsscript.json` and replace everything in it with [`paste-into-apps-script/appsscript.json`](paste-into-apps-script/appsscript.json).
4. Save (Ctrl+S or Cmd+S), go back to the Sheet and reload the page. A **Profile Builder** menu appears after a few seconds.
5. **Profile Builder > Make practice data (demo)**. The first time, Google asks for permission: **Review permissions**, pick your account, **Advanced**, **Go to the project (unsafe)**, **Allow**. Google calls it "unsafe" only because the club's script isn't published and reviewed by Google. It asks for:
   - **Drive**, to read the report card PDFs, make their text copies, find the student folders and put the profile Docs in them;
   - **Docs**, to write the profile Docs;
   - **this Sheet only**, to read the questionnaire and Settings and write the tool's own tabs;
   - **showing a menu and messages** in the Sheet.

   It never shares, deletes, renames or moves your files, never sends email and never connects to anything outside Google. (If your school account doesn't allow it, ask the tech office; never try it with real student data in a personal account.)

   Then run **Make practice data (demo)** again if it stopped for permission. It makes a folder "Profile Builder practice (demo)" next to the Sheet, fills in the Questionnaire tab and both folder links in Settings, and says what it made.
6. **Profile Builder > Check my data**. It says "Checked: 10 students on your list, 58 PDFs (56 matched), 4 problems." The Problems tab lists the planted cases: two rows sharing one ID, two folders matching Lena Fernhollow, and two PDFs whose names don't say whose they are.
7. **Profile Builder > Build profiles**. It takes a few minutes (Google turns each of the 58 PDFs into text once). It ends "Done: 9 created, 0 updated, 0 unchanged, 1 skipped." with 6 problems, all planted: the shared ID, an empty "scan" PDF, a PDF for a student who isn't in the questionnaire, Lena's two folders, a PDF in a layout the tool doesn't recognize (shown as read in Felix's profile), and Omar, who has no PDFs. If it stops early to stay under Google's limit, run it again.
8. Open "Class of 2028 (demo)" in Drive and open two profiles, say Ada Applewood's and Theo Van Linden's. In Maeve O'Hollis's folder, "Previous school transcript (demo)" is still there, untouched.
9. In Ada's profile, type a line under **My notes**. In the Questionnaire tab, change one of Ada's answers.
10. **Build profiles** again. It says "0 created, 1 updated, 8 unchanged, 1 skipped" and turns no PDF into text. Ada's profile shows the new answer, and your note is still there.

When you're done, you can delete the practice Sheet and the "Profile Builder practice (demo)" folder yourself.

## Real use

For a counselor, in their own account. The real Sundial layout comes first: until a later, small update teaches the tool the real report card layout, real PDFs show up "as read" in each profile, with a Check problem.

1. Make a copy of the practice Sheet (**File > Make a copy** carries the script along), or paste the script into a new Sheet the same way as in Try it.
2. Import the questionnaire export as a tab (**File > Import > Upload > Insert new sheet(s)**) and put that tab's name under **Questionnaire tab** in Settings.
3. Check the **Column:** keywords in Settings against the export's headers (the defaults look for "student id", "email", "first name", "last name" and so on).
4. Download the students' end-of-term report card PDFs from Sundial into one Drive folder, and paste that folder's link under **PDF folder** in Settings.
5. Paste the link of the folder holding your student folders (your Class of 2028 folder, say) under **Student folders**.
6. If the questionnaire covers other counselors' students, put your name under **Only build for counselor**, as it appears in the Counselor column.
7. **Check my data**, read the Problems tab, fix what it asks, then **Build profiles**.
8. Run **Build profiles** again whenever new PDFs or answers come in. Only what changed is rebuilt.

The club never needs access to your Drive and never sees real files. If something goes wrong, describe it to the club using made-up names. Never paste a real report card or answer into an AI chat.

## Student data

This repository is public, and college counseling data is sensitive: teacher comments, grades, questionnaire answers, recommendation letters. Build and test with made-up students only ("Applewood, Ada", emails at @example.org). Never commit real student data, exports, PDFs or Docs, or any Sheet, Doc, file or folder ID or link; the tool reads links from the Settings tab at run time. `.gitignore` blocks `*.pdf`, `*.xlsx`, `*.csv`, `*.zip`, `real-data/` and `demo-output/`, and the safety test fails if the school's email domain or a Google Docs or Drive link is ever committed.

The tool itself never shares a file, never deletes, trashes, renames or moves the counselor's files, never edits a Doc it didn't make, never touches My notes, never guesses whose PDF or folder something is, and copies every answer and comment exactly. `test/safety.test.js` checks the code for all of that on every pull request.

## Version 2

Version 2 would ask Gemini to suggest the standout comments, in a way that keeps every quote word for word: the model only picks sentence IDs, and the tool copies those sentences from the original comments. It needs the school's own Google Cloud account (the Vertex AI service, set up by the tech office), the student's name removed from what's sent, and Mr. Gibbs's and the tech office's sign-off first. This version builds and tests those pieces in `apps-script/Highlights.gs` with no network, and nothing calls them; nothing in this version calls any AI.

## Repository layout

```
case-e-college-counseling/
├── README.md                  ← this file
├── AGENTS.md, CLAUDE.md       ← rules and context for AI coding tools
├── docs/
│   ├── spec.md                ← the build spec (never edited)
│   └── decisions.md           ← every call made while building, and the milestone checklist
├── apps-script/               ← the source, one file per job
│   ├── Config.gs              ← Settings defaults and reading the Settings tab
│   ├── Questionnaire.gs       ← columns, names, questions, the counselor filter
│   ├── SundialLayout.gs       ← the only file that knows the report card layout
│   ├── Match.gs               ← matching names, PDFs and folders to students
│   ├── Profile.gs             ← what goes in each profile Doc, the fingerprint, safe rebuilds
│   ├── Highlights.gs          ← version 2 groundwork (connected to nothing)
│   ├── PracticeData.gs        ← the practice data generator and Make practice data
│   ├── Code.gs                ← the menu, and all the Sheets, Drive and Docs work
│   └── appsscript.json        ← the manifest: permissions and the Drive service
├── paste-into-apps-script/    ← generated by npm run bundle; this is what people paste
├── scripts/
│   ├── bundle.js              ← npm run bundle
│   └── demo.js                ← npm run demo
├── test/                      ← npm test (helpers/ has the loader and the Google fakes)
├── .cursor/rules/             ← Cursor rules (club workflow and project context)
└── .github/                   ← PR template, CI (npm test on every PR), CODEOWNERS
```

## Working on this repo

You need Git and Node.js 22 or newer. There's nothing to install: the project has no dependencies.

- `npm test` runs every test, including the safety test.
- `npm run demo` runs the whole tool on practice data against the fakes, prints each finish message and the Problems tab, and writes every profile as text into `demo-output/`.
- After changing anything in `apps-script/`, run `npm run bundle` and commit the updated `paste-into-apps-script/` files (a test checks they match).
- Branch from `main` as `feature/<short-description>`, `fix/<short-description>`, or `chore/<short-description>` (lowercase, hyphens). Every change goes through a pull request with at least one approval. `main` can't be pushed to directly.
- Never commit secrets or real student data.
- Cursor rules for this project are committed in `.cursor/rules/`. You don't need to paste anything into your IDE settings.
- The full Git walkthrough for beginners is the club's **[Developer Onboarding Guide](https://github.com/CivicAIClub/docs/blob/main/developer-onboarding.md)**.

## Definition of done (Phase 1)

Build profiles turns the practice data into one correct profile per student in the right folders, a rerun changes nothing it shouldn't and never touches My notes, every problem is listed in plain English, `npm test` passes in CI including the safety test, and a club member can demo it in five minutes.

The first real run, in a counselor's own account, waits for the real Sundial layout and the counselor's go-ahead.

## Contributors

- **Cayden Auyang:** club lead; set up this repository
- **James Lake:** Case Lead; developer
- **Keke Li:** lead developer
- **James Tian:** developer
- **Alex Tong:** developer
- **Erin Park:** developer
- **Claire Desrosiers:** developer
- **Mason Gordon:** developer
- **Luke Ryan:** developer
