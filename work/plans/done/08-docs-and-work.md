# 08: Full docs and work, kept true by scripts

Approved: the owner, 2026-12-24, in the chat: "go ahead write the starters repo and the plans that going to be excuted"

Needs: none

Branch: main

- **Step:** 0 of the roadmap
- **Needs first:** plan 00

## The request, word for word

> recheck the structure especially the docs and work they must be advanced the way we did with [three of his other projects] , and what this zhioua os is building for the starters

And with his yes:

> just make sure to add to each repo or repo the skills that are needed and their library or framework provide

## Goal

Any person or agent finds the one page that answers a question, and the pages stay true because scripts refuse what is
not. Each app holds the skills that its makers publish.

## Done means

- [x] The docs check fails on a broken link, on a page over its size, and on a page missing from the index. Each is tried by breaking it.
- [x] The work check fails on a plan built without its approval line. Tried.
- [x] `pnpm run map` writes the code map and the work index; the check fails when one is stale. Tried.
- [x] An empty page fails. Every page of the tree on the architecture page exists and says something true.
- [x] Each app and the contract client has its own page beside its code.
- [x] The project's own guard blocks a secrets file, a forced push, a skipped hook, a tag and a release, and asks before a push. It has its own tests.
- [x] Before a push the whole check runs, then a look for unused code, then a look for known holes in the packages.
- [x] Each app holds its makers' skills for both agents, unchanged, each with source, commit and licence.

## Slices

1. The scripts and their tests.
2. The pages of `docs/` and `work/`, and the three skills of the root.
3. The makers' skills in each app.

## Not in this plan

- The pages about texts and screens (`languages`, `add-a-text`, `screens`): plan 09, with the thing they describe.
- A typed work log: the script-written index replaces it (decision 0020).

## Open points

None.

## Tests and settings that change

- New: the tests of the checks, in `scripts/test/`.
- Changed: none. The foundation is not on `main` as finished yet, so there is nothing to compare with.

## Log

- 2026-12-24: the guard and its 1,916 tests were in place before the pages, in the owner's own window (ticket 001).
- 2026-12-24: the scripts of the starter base expect one app; they were adapted to three apps, to tables of needs with letters, and to a versions page that names every package.
- 2026-12-24: Tailwind read the makers' skills as if they were our pages, and the CSS of the shop front grew by a third. Both fronts now look for class names in `src` only.
- 2026-12-25: the look for known holes stopped on pnpm 12.8.1 itself (critical, GHSA-jg5c-8mvg-5wph; it needs a setting that is off here). The repository now names pnpm 12.30.1, and the look is clean.
- 2026-12-25: a release was cut on a copy without a remote: one commit with the change list, both version numbers and the contract, and a tag. Nothing left the laptop.

## Proof

On 2026-12-25, `pnpm exec lefthook run pre-push` ended with 0 and printed `verify: PASS all 10 stages (101.0s)`, then
`audit:prod CLEAN`. The tests of the scripts: 2,084, of which 2,083 passed and one was passed over, because this Windows
account may not make a link to a file. They break a page, a plan, a skill or a map on purpose and read what the check says.
