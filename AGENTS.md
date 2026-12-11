# Case E: College Counseling

This project is the Student Profile Builder for Mr. Wolanin, Senior Associate Director of College Counseling at Pomfret School. It is a Google Apps Script in a Google Sheet that gathers each junior's questionnaire answers and end-of-term teacher comments (from report card PDFs downloaded from Sundial) into one profile Doc in that student's Drive folder. The counselor still writes every recommendation letter. The full spec is `docs/spec.md`; calls made while building it are in `docs/decisions.md` (where they differ, `docs/decisions.md` wins, except that the safety rules and the safety test always win over both).

## Status (as of December 11, 2026)

- **Shipped:** the Student Profile Builder on practice data (#7, merged December 10, 2026): the Profile Builder menu, one profile Doc per student, 176 tests including the safety test, and CI on every pull request.
- **Open:** it has not run in Google yet, only against the in-memory fakes. `SundialLayout.gs` reads a made-up layout until we see a real Sundial PDF. Version 2 pieces in `Highlights.gs` are connected to nothing. The pull request had no screenshots.
- **Next:** run the README's 10-minute "Try it" check in Google Sheets on practice data and add practice screenshots; demo it to the College Counseling Office; then a small PR that rewrites only `SundialLayout.gs` for the real layout.
- **Waiting on:** the case team (lead: James Lake) for the Google check; the College Counseling Office for a real report card layout and sign-off before Version 2.

## How we work

- This is a standalone project repository. Paths start at its root. The old `Civic-AI-Github-Repository` monorepo is archived; do not edit it or use old `projects/` paths.
- Developers are high school students learning together. Prefer clear code over clever code. If you generate code the developer cannot explain, say so and explain it in plain English.
- Never push to `main`. Work on a branch, open a pull request (PR), and get at least one approving review before merging.
- Use `feature/<short-description>`, `fix/<short-description>`, or `chore/<short-description>`: lowercase, hyphens, no spaces. Old case prefixes are retired.
- Make small, frequent commits with plain-English messages. Use `.github/pull_request_template.md` for PRs.
- For Git, branching, PRs and merge conflicts, use the club's [Developer Onboarding Guide](https://github.com/CivicAIClub/docs/blob/main/developer-onboarding.md) instead of guessing.

## Commit and PR messages

- Never add `Co-authored-by`, `Generated with`, `Made-with`, `Claude-Session`, or any other AI attribution line to a commit message or PR description.
- When squash merging, delete any such lines GitHub adds to the merge message.

## Stack

- Google Sheets, Docs and Drive with Apps Script (V8 runtime). The Sheet is the control panel; the script lives in it.
- Source code is in `apps-script/` (one `.gs` file per job). `npm run bundle` joins it into `paste-into-apps-script/ProfileBuilder.gs`, the one file people paste into Apps Script, and copies `apps-script/appsscript.json` next to it.
- Tests run in Node 22 or newer with `node:test`, against in-memory fakes of the Google services (`test/helpers/fakes.js`). No dependencies.
- No AI, no model calls and no network in this version. Version 2 (later, after sign-off) will ask Gemini through the school's own Google Cloud account to pick standout comments; this version only builds and tests those pieces in `apps-script/Highlights.gs` and connects them to nothing.

## Deliverable

- A "Profile Builder" menu in the Sheet with Check my data, Build profiles and Make practice data (demo).
- Inputs: the junior questionnaire (a Naviance export imported as a tab; columns found by keywords in the Settings tab) and a Drive folder of report card PDFs, one PDF per term.
- Output: one profile Doc per student, in that student's folder: questionnaire answers, end-of-term teacher comments (newest term first), a Standout comments section, and a My notes section the tool never touches. Running it again brings each Doc up to date without duplicating anything.
- Everything about the Sundial PDF layout lives in `apps-script/SundialLayout.gs`. It reads the practice layout today; a later, small PR rewrites only that file once we see a real Sundial PDF.
- Phase 1 is done when Build profiles turns the practice data into one correct profile per student in the right folders, a rerun changes nothing it shouldn't and never touches My notes, every problem is listed in plain English, `npm test` passes in CI including the safety test, and a club member can demo it in five minutes.

## Boundaries

- The tool only gathers and organizes. Never write or draft recommendation letter text; no AI-written letters. Adaptive questions must wait for counselor approval.
- Safety rules from `docs/spec.md`, enforced by `test/safety.test.js` (never weaken it to make something pass): made-up students only; never see or ask for real data; no network and no AI; never share a file; never delete, trash, rename, move or edit the counselor's files; never touch My notes or edit a Doc the tool didn't make; never guess a student; copy text exactly; no email and no triggers.
- This is a public repository. Use made-up students for building, testing and examples ("Applewood, Ada"; emails at @example.org). Never commit real student records, grades, essays, teacher comments, questionnaire answers, recommendations, exports, PDFs or documents.
- Never commit Sheet, Doc, file or folder IDs or links. The tool reads links from the Settings tab at run time, so no `.env` is needed.
- Never commit secrets: no API keys, tokens or `.env` files. If a credential or ID is ever needed, keep real values in a gitignored local `.env` with a placeholder line in `.env.example`.
- If a developer pastes a real credential or real student data into a file or a chat, stop and tell them.
- Never edit `.github/CODEOWNERS`, the repo settings or rulesets from an AI tool.
- Keep code at the repository root; there is no `projects/` folder. Keep the README accurate for setup.
- Team: Case Lead James Lake; developers as listed in the README. Keep the README table, the Cursor rule and `.github/CODEOWNERS` in step when the team changes.

## Setup

1. Install Git and Node.js 22 or newer (the LTS installer from nodejs.org).
2. Clone the repo, open its folder, then run `npm test`. There is nothing to install: the project has no dependencies.
3. `npm run demo` runs the whole tool against the fakes and writes each practice profile as plain text into `demo-output/` (gitignored).
4. After changing anything in `apps-script/`, run `npm run bundle` and commit the updated `paste-into-apps-script/` files (the bundle test checks they match).
5. To try it in Google Sheets on practice data, follow "Try it" in the README.

## Beginner quick start

Full guide: https://github.com/CivicAIClub/docs/blob/main/developer-onboarding.md

1. First time: check Git with `git --version`, set your Git name and GitHub email, accept the club invite, and sign in with GitHub Desktop or `gh auth login`. Clone only your project's repo, open its folder, and read its README setup steps.
2. Start each work session from the latest main, then make a branch:

```sh
git checkout main
git pull origin main
git checkout -b feature/short-description
# Make and check your changes before continuing.
git status
git add .
git commit -m "Describe your change"
git push --set-upstream origin feature/short-description
```

Use `feature/`, `fix/`, or `chore/` as appropriate, with lowercase names and hyphens. Commit small working pieces; do not edit or push main directly.
3. Open a PR on GitHub, fill in the template, and get someone else's approval and passing checks where CI exists. Push review fixes to the same branch. After it is merged, pull main again before starting another branch.
4. If stuck, ask in the case chat, then Keke, then Luke or Cayden. Ask before doing anything drastic.

## Sources

- `docs/spec.md` and `docs/decisions.md`
- `README.md`
- `.cursor/rules/case-e-college-counseling.mdc`
- `.cursor/rules/civic-ai-workflow.mdc`
- `.cursor/rules/commit-messages.mdc`
- [Developer Onboarding Guide](https://github.com/CivicAIClub/docs/blob/main/developer-onboarding.md)
