# Handoff

Where the work stands. Rewrite this file at the end of every session.

## State on 2026-12-24

- The owner chose the names: brand **ZIWI**, repository **`ziwishop`**, public.
- The foundation is built: `work/plans/active/00-foundation.md`. Three of its lines are still open, all from ticket 001.
- Plans 01 to 07 are written and wait for the owner's approval. None is approved.
- Nothing is hosted. No database exists yet.

## What passes today

`format:check`, `secrets`, `typecheck`, `build`, `test`, `contract:check` for the whole workspace, and `lint` for
`apps/admin`. `pnpm verify` as a whole stops at `lint`.

## The owner's latest request (2026-12-24), not done yet

> it will build it's starters of needed repos but before it will provide me the artifact of how the architechture eah repo how will be it's starter and what dependency we going to use and all of that

So before anything else is built, the next session makes one artifact page for the owner:

1. The architecture as a C4 model: context, containers, the components inside the API. Each box marked "exists today" or "planned in step N".
2. The repositories: one repository with three apps (as built here, decision 0002) beside one repository per app, with what each costs and a recommendation. The owner chooses.
3. For each repository or app: how its starter will be (the folder tree, one plain line per folder).
4. The dependencies, each with its version read on that day and one clause on why.
5. The set-up for agents and people, and what "done" means for each starter.
6. What already exists here, and what would be kept, reshaped or redone under each choice.

Nothing is built or changed before the owner's yes on that page.

## Waiting for the owner

1. **Ticket 001:** place the lint config files of `apps/api` and `apps/storefront`, choose the code style, and decide on `.claude/settings.json`. Until then `pnpm verify` is red at `lint`.
2. **Approve plan 01** (first product) by filling its `Approved:` line. It needs a running PostgreSQL: start Docker Desktop first.
3. **The open questions** in `docs/open-questions.md`. Q1 (the first country) blocks plans 03, 04 and 07.

## Next session starts with

1. Read `AGENTS.md`, this file, `docs/README.md`.
2. Make the artifact above and wait for the owner's yes.
3. If ticket 001 is closed: run `pnpm run lint`, fix what it finds in the code, run `pnpm verify` on a fresh clone, tick the last lines of plan 00 and move it to `plans/done/`.
4. Plan 01, slice 1 (the database), only once its `Approved:` line is filled.

## Not checked

- `pnpm verify` on a fresh clone.
- `lint` in `apps/api` and `apps/storefront` (never run; their code may need small fixes once the config exists).
- The apps on macOS or Linux. Everything ran on Windows 11.
- Keyboard use of the shop front beyond the skip link and focus styles.

## Suggested, not done

- A licence file. A public repository without one keeps all rights with the owner.
- A `docs/architecture/c4-model.md` with the same C4 model as text, so it lives beside the code.
- Commit `apps/storefront/AGENTS.md` (Next's own guidance for agents, written by `next dev`).
