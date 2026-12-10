# Decisions

`docs/spec.md` is the spec and is never rewritten. This file records the calls made while building it. Where the two differ, this file wins, except that the safety rules and the safety test always win over both.

## Milestones

- [x] 1. Context: Cursor rule, AGENTS.md, README table, docs/spec.md, this file, package.json, CI, .gitattributes, .gitignore, smoke test, PR template heading.
- [ ] 2. Config.gs, Questionnaire.gs and Match.gs, with their tests.
- [ ] 3. SundialLayout.gs and the practice generator's PDF text, with the layout tests.
- [ ] 4. Profile.gs, with its tests.
- [ ] 5. Highlights.gs, with its tests.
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

## Done checklist (copied from the spec)

- [ ] npm test passes locally, and every test file above exists.
- [ ] npm run demo runs with no errors. Every row in its Problems tab is one you planted on purpose. Each profile in demo-output/ reads well as a whole, and its comments are word for word what the generator wrote.
- [ ] A second Build profiles on the same data reports every student unchanged and converts no PDF.
- [ ] paste-into-apps-script/ProfileBuilder.gs and paste-into-apps-script/appsscript.json are up to date.
- [ ] No real student data, links or IDs anywhere in the branch. Practice emails end in @example.org.
- [ ] No TODO, FIXME or placeholder logic in apps-script/.
- [ ] docs/spec.md is this text, unchanged. docs/decisions.md lists every call you made. The README, AGENTS.md and the Cursor rule agree with both.
- [ ] The PR is open into main, titled "Student Profile Builder (practice data)", with the template filled in, and not merged. If gh isn't logged in, the branch is pushed and you have the compare link. If pushing failed, everything is committed locally and you say so.
