# 11: One structure, the missing pages, and releases

Approved: the owner, 2026-12-25, in the chat: "okay provide now begin the excution i want all things and the plan ready to be excuted"

Needs: none

Branch: main

- **Step:** 0 of [the roadmap](../../ROADMAP.md), before plan 01
- **Needs first:** nothing. Slice 1 needs the owner for one line, because three files are guarded. The other slices do not
  wait for it
- **Rests on:** [the page the owner approved](https://claude.ai/artifact/4gYDie6SiHXhA5Q1Atwd5s) (only the owner can open it) and owner
  decision 0006

This plan names the new places. Until slice 2 is done the files still have their old names.

## The request, word for word

> i checked now the repo that u created on github , i dont see as we did in [three of his other projects] : adr , architecture (c4model,backend design and so on everything needed) i want you to review what u did and tell me if this plugin dosent offer or what , i need to understand as we need to make sure every new project has same structure especially for docs and works ; also we neeed to have a release and tag so when we finish the full plan realeease and tag it ;;; make a review for everything use opus 5.6 at max effort

And, after the review:

> do a final round using fable 5.2 at max effort and let it decide after runing multisubagents of opus 5.6 at xhigh effort to check on anathropic ,matpockok and other famous enginners in last 2 months what uses for a best repo strucutre than provide me with a fable max decesion on the same artifact , iwant it to look like a photo of a repos structure

The words in square brackets stand for names: this repository is public. The owner's yes, word for word, is owner decision 0006.

## Goal

ZIWI has the one structure that every new project gets. Somebody who knows nothing of ZIWI understands from three pages how
it is built. A version can be released, and taken back.

## Done means

- [x] The seven names are changed, two pages are merged into their neighbours, `work/requests/` is gone, and a search finds no old name in a living page, a script, a test, a skill or a setting.
- [x] Every sentence of the owner that stood in `work/requests/` stands on top of its plan or in a client decision.
- [x] Each of the 21 records says its context in one to three sentences, with the source. Five new records are written, and stay "Proposed" until the owner accepts them.
- [x] `docs/architecture/` holds `c4-model.md`, `backend-design.md` and `data-model.md`, each at most 200 lines. Each says what exists today, what is decided for a later step, and what waits for an answer.
- [x] A fresh reader who saw only these three pages answers the ten questions below.
- [x] Each contradiction below has its one answer, and the pages, the records and plans 01 to 07 say the same.
- [x] A release rehearsal gives 0.1.0 with the same number in all five packages, and `docs/how-to/release.md` holds the way forward and the way back.
- [x] Each repair and each new rule of the checks has a test that was red before it.
- [x] `pnpm verify` is green on a fresh copy, and a fresh reader has gone through the whole change.

## Slices

Each ends with `pnpm verify` green and one commit.

1. **The guarded files.** The settings of Claude Code ask before every way of adding, removing or updating a package, and before a pull request is merged. The lint of both fronts refuses a sentence that is written straight into a page. The owner opens the files with one line; until then this slice waits and the next one starts.
2. **Names.** `docs/decisions/` becomes `docs/adr/`. `docs/owner-decisions/` becomes `docs/client-decisions/`. `docs/CONTEXT.md` becomes `GLOSSARY.md` in the root. `docs/deployment/README.md` becomes `docs/devops-ci-note.md`. In `docs/reference/`, `versions.md` becomes `docs-sources.md` and `agent-material.md` becomes `agent-skills.md`. `docs/design/atelier.md` becomes `docs/design/README.md`. With them go the scripts, their tests, the skills and every link.
3. **Merges.** `docs/architecture/overview.md` goes into `c4-model.md`. `docs/product-brief.md` becomes the first part of `docs/requirements.md`. `work/requests/` goes once each sentence in it has its new place.
4. **Records.** The form gains "Context", and the 21 records get theirs. Nothing that was decided changes. Five new records: ids and rules for every table; texts and addresses in three languages; the rules of the contract; modules and the tables they own; releases and tags.
5. **Pages.** `c4-model.md`: people and outside systems, the programs, one request in motion, where it runs. `backend-design.md`: each module, what it owns and may use, the path of a request, the rules of the contract, what is not known yet. `data-model.md`: the rules for every table, the catalogue and the prices in full, the other areas by name. Then the contradictions. Plans 01 to 07 say which pages they need and which they change. New questions for the owner go to `docs/open-questions.md`, each with a suggestion.
6. **Releases.** One command gives all five packages the number, and it stops when `main` lacks something that GitHub has. The number is always given by hand and comes from the roadmap: a finished step raises the middle number, a repair the last one. GitHub will accept nothing on `main` that it has not checked, and a release makes a new commit. So the commit first goes to a branch `release`, where GitHub checks it, then to `main` together with the tag. `docs/how-to/release.md` says this in the owner's own lines, and the way back too.
7. **Checks and repairs.** The rules under "New" below, the new limits (`AGENTS.md` 120 lines, 60 in an app, a record 40), and the plan form with "Docs that change" and "Risks". `docs/README.md` lists the pages still to come, each with its reason. `AGENTS.md` gets two lines: finished plans and the research are history, never rules; and the glossary is `GLOSSARY.md`, because some skills still say `CONTEXT.md`. Its rule 6 names promising a piece as well as lowering the stock (answer 1).
8. **A fresh reader** goes through everything. Corrections, the handoff, and the report to the owner, who then looks.

## One answer for each contradiction

The review found these. A need keeps its row as it is: what was wrong is corrected in the pages and the plans.

| #   | What disagrees                                                                                                                    | The one answer                                                                                                                                                                                    |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Pieces of an order that is not sent are "promised" (record 0009), but after five orders "the stock is 0" (plan 03)                | An order promises pieces, sending lowers the stock. Plan 03 tests that no free piece is left. Plan 05 lowers the stock when it sends                                                              |
| 2   | The test of plan 05 has a discount, and discounts come in plan 06                                                                 | An order line holds a discount from plan 03 on. It is zero until plan 06, and the test of plan 05 fills it                                                                                        |
| 3   | The menu shows Sale in step 2, and sale prices come in step 6                                                                     | Plan 02 builds the menu with New. Plan 06 adds Sale and serves S1 as well                                                                                                                         |
| 4   | The return rule stands on the product page in step 3, and the rules are set in step 5                                             | The days and the fee are set in the admin from plan 03 on. The longer time for chosen dates stays in plan 05                                                                                      |
| 5   | A wrong parameter is named in the reader's language (plan 01), and a front reads only `status` and `type`                         | An error carries a list of fields, each with a code. A front turns the code into words                                                                                                            |
| 6   | The research refreshes a page when staff save, and the shop front may not hold a route for it                                     | A page is kept for a short time and then asked for again. The bag and the checkout always ask. Plan 01 records the time                                                                           |
| 7   | Sign-in needs cookies (record 0010), and the API refuses them today                                                               | One address for each front, with the API under `/api` of both. So no cookie crosses an address                                                                                                    |
| 8   | The order calls the payment (record 0012), and the payment sets the state of the order (plan 04)                                  | Payment uses Order, never the other way round                                                                                                                                                     |
| 9   | Background work is drawn as a part of its own, and the server has no such part                                                    | It runs inside the program of the API until it gets in the way there                                                                                                                              |
| 10  | The admin's menu says Products in step 2, Content in 6, Settings in 7                                                             | Products 1, Content 2, Settings 3, as the plans build them                                                                                                                                        |
| 11  | Plan 03 and record 0010 promise accounts for buyers, and no need asks for them                                                    | A question for the owner. Suggested: none in Version 1, and that slice falls away                                                                                                                 |
| 12  | The research keeps every price from the first day, and plan 06 builds that history                                                | A price is a row with a start date from plan 01 on, and is never overwritten                                                                                                                      |
| 13  | "Buyer" and "customer" are both used, and neither is explained                                                                    | A buyer uses the shop front. A customer is a buyer with an order, as staff see them. Both go into the glossary                                                                                    |
| 14  | The first country stops steps 3, 4 and 7 (roadmap), and plans 05 and 06 depend on it too                                          | It stops 3 to 7                                                                                                                                                                                   |
| 15  | Detail is decided in the slice (`work/README.md`), and the shape of data needs a record before the code (skill `record-decision`) | What is costly to change is decided on the architecture pages before the plan that needs it is approved: tables, states, borders, the contract, who may do what. The rest is decided in the slice |
| 16  | An address unknown at the build answers "not found", and staff add products after the build                                       | The language is checked in the layout, not by closing every address under it. Slice 7                                                                                                             |
| 17  | The server takes `main` (record 0019, the server page, plan 07), and owner decision 0006 says that it runs only a tag             | It runs only a tag, from its first day on. Record 0019 keeps its words until record 0026 is accepted                                                                                              |

## Ten questions the three pages must answer

1. Which programs run, and which of them talk to each other?
2. How does a product get from the database onto the page of a buyer, step by step?
3. Which module owns a price, and who else may write it?
4. What belongs to a product, what to a colour, and what to a variant?
5. How is a price kept, and what becomes of the old one when it changes?
6. In which language does the API answer, and what happens when a text is missing?
7. What does an error look like, and how does a page know which field is wrong?
8. What does an order do to the stock, and what does sending do?
9. What is not decided yet, and what is built meanwhile?
10. Where will each program run, and how does a version get there?

## Not in this plan

- The push, the two rules on GitHub (nothing on `main` without the green check, a tag never moves), the tag `v0.1.0` and its page: the owner's, after a look at the result. The first green run on GitHub closes plan 10.
- `storefront-design.md` and `admin-design.md`: inside plan 01. `order-and-stock.md`: the stock part before plan 02, the rest before plan 03. `auth-flows.md`: before plan 03.
- Any table, product or page of the shop: plan 01.
- Four ideas, only if the owner wants them: the owner's words by date, a licence file, a page on personal data before plan 03, a page on GitHub that makes itself from a tag.

## Open points

1. **The five new records.** The owner gets them in five lines after slice 8. Suggested: accept them, because plan 01 builds on them.
2. **The new questions, Q11 to Q17.** None stops plan 01. Each has a suggestion beside it.
3. **A hole in a package that nobody has repaired yet** stops every push and every release, also an urgent repair of our own: `audit:prod` counts it whatever pnpm is told to pass over (tried). Suggested: leave it so until the shop is open, and decide the way out in plan 07.

## Docs that change

- `AGENTS.md`, `README.md`, `GLOSSARY.md`, `apps/api/AGENTS.md`, `packages/api-client/README.md`
- `docs/README.md`, `docs/requirements.md`, `docs/open-questions.md`, `docs/devops-ci-note.md`
- `docs/adr/README.md`, `docs/adr/_template.md` and the records in `docs/adr/`
- `docs/architecture/c4-model.md`, `docs/architecture/backend-design.md`, `docs/architecture/data-model.md`
- `docs/how-to/release.md`, `docs/how-to/add-a-part.md`, `docs/reference/problem-codes.md`
- `docs/client-decisions/`: the owner's words move there
- `work/README.md`, `work/ROADMAP.md`, `work/plans/_template.md` and plans 01 to 07

## Risks

- **A change goes around the check.** Then a page is false and nothing says so. GitHub runs the same check, and `main` accepts nothing without it, from before plan 01.
- **GitHub may still refuse the release commit.** Its docs describe the way over a second branch, and nobody tried it here. `v0.1.0` shows it. If it is refused, the branch goes in through a pull request with a merge commit, and the tag stays where it is.
- **Too much design too early.** Later areas get their names only, and a page says what is not decided.
- **The change of names is wide.** It is one commit, made by a script that was tried on a copy, and it ends with a search for the old names.
- **A public repository.** No name of a client, no detail of the server.

## Tests and settings that change

- New, in `scripts/test/check-work.test.mjs`:
  - "a plan that started without the owner's yes is refused".
  - "a plan is not done while a page under 'Docs that change' is as it was", and "an approved plan says which docs change".
- New, in `scripts/test/check-docs.test.mjs`:
  - "a page of the first day may not be missing".
  - "a program, a package or a module that its page leaves out is refused", and "a table that the data page leaves out is refused".
  - "a guide over 120 lines, a guide of an app over 60 and a record over 40 are refused".
- New, in `scripts/test/map.test.mjs`: "a test of a need counts only when the test command of its app runs it".
- New, in `scripts/test/settings.test.mjs`: "every way to add, remove or update a package asks first, and so does a merge", and "a sentence straight in a page is refused in both fronts".
- New, in the shop front: "no layout closes the addresses under it".
- Changed:
  - `.claude/settings.json`: from two forms of a package command to all of them, and `gh pr merge`.
  - `apps/storefront/eslint.config.mjs` and `apps/admin/eslint.config.js`: one rule more.
  - `.github/workflows/verify.yml`: from `main` to `main` and `release`, and one path in a comment.
  - `.markdownlint-cli2.yaml`: `work/requests/` is no longer left out, because it is gone.
  - `.release-it.json`: from two packages to all five, and `main` must hold what GitHub has.
  - `pnpm-workspace.yaml`: one path in a comment.
  - `package.json`: the new list `judges` with the two scripts of the contract check, so that they cannot change unseen.
  - `scripts/check-docs.mjs`, `scripts/check-work.mjs`, `scripts/map.mjs` and `scripts/test/`: the new names, the new limits and the rules above.

Each of them finds more than before. None is taken out.

## Log

- 2026-12-25: planned from three reviews and one decision, and approved.
- 2026-12-25: two fresh readers tried the plan before anything was built. Corrected: answer 17, which owner decision 0006 had given already; rule 6 of `AGENTS.md`, which answer 1 touches; two more pages under "Docs that change"; open point 3. The list of tests and settings is as it was approved.
- 2026-12-25: slices 1 to 7 built, one commit each. The owner opened the three guarded files for slice 1.
- 2026-12-26: a reader who saw only the three architecture pages answered the ten questions, and named where the pages disagreed. Fable read the whole change and the five new records. Corrected: one address for a product in all three languages, a server that starts only with the sign-in of staff, who may ask the health routes, and which price row counts. Decision 0005 has a fourth test.
- 2026-12-26: two checks find more, and the list above does not name them. `written()` in `scripts/map.mjs` took a form's own line for a proof, because the forms are written with `_` and it knew only `*`. The shop front tests the link home on the page "not found" again, in each language; that line was lost in plan 09.
- 2026-12-26, the owner accepted decisions 0022 to 0026 and the changed checks (owner decision 0007). The push is still to come.
- 2026-12-26: under load the tests of the scripts were red now and then: `scripts/map.mjs` gave its error back while a second git still ran in the folder, and Windows then refuses to delete it. It waits for both now, with a test that was red first.
- 2026-12-26: the owner gave the word to push. The first run on GitHub was red, in `docs:check` only: four names that git ignores counted as missing. On Linux pnpm links each package into `node_modules`, and git gives no answer about a path behind a link, nor about the others in the same question. `scripts/check-docs.mjs` now asks for the link itself. The new test was red on Linux before that, and all other stages were green there.

## Proof

On 2026-12-26, on a fresh copy of commit `8277812` on the owner's laptop, after `pnpm install --frozen-lockfile`:

- `pnpm verify` printed `verify: PASS all 10 stages (288.9s)`.
- `pnpm run audit:prod` printed `audit:prod CLEAN (info 0, low 0, moderate 0, high 0, critical 0)`.
- `pnpm run release:dry 0.1.0`, tried on a copy at slice 6, gave 0.1.0 and left no tag.

The same day on GitHub and Linux, for commit `8e9afa4`: `verify: PASS all 10 stages (45.2s)`, [run 51971101444](https://github.com/mohamedzhioua/ziwishop/actions/runs/51971101444).

Not shown by this plan: a real release. It comes next, and `docs/how-to/release.md` is corrected with what happens.
