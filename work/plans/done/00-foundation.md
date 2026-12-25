# 00: Foundation

Approved: the owner, 2026-12-24, in his own words: "u do create it and create the starters with the plans to be excuted"

Needs: none

Branch: main

- **Step:** 0 of the roadmap
- **Rests on:** decisions 0001 to 0003, 0006 to 0008, 0013 to 0016

## The request, word for word

> give me now the suggestion and recomended name so i can create a repo or display them here and u do create it and create the starters with the plans to be excuted

## Goal

The repository exists with its three apps as skeletons, one contract between them, one check, and the docs and plans that
say what comes next.

## Done means

- [x] One pnpm workspace; every dependency exact, at least a day old on 2026-12-24.
- [x] API: `GET /api/health/live` answers; errors are problem+json; a bad setting stops the start and names the variable. 22 tests.
- [x] The contract is committed; the client is generated from it; `contract:check` fails when either is out of step (tried by changing the file).
- [x] Shop front: the shell and the home page in the Atelier look, a not-found page. Its test starts the built app. Looked at on a wide screen and at phone width.
- [x] Admin: the menu with eight pages, and a Home panel that shows whether the API runs, through the generated client. 7 tests.
- [x] Git hooks: staged files (no `.env`, no secret, formatted) and the commit message.
- [x] Docs: brief, requirements, open questions, 17 decisions, the look, glossary, conventions. Work: roadmap, seven plans, tickets, the owner's requests, the handoff.
- [x] `lint` passes for the whole workspace, and it catches a mistake made on purpose in each of the three apps.
- [x] `pnpm verify` passes on a fresh clone.
- [x] The deny and ask-first rules for Claude Code exist, and the owner's code style is used everywhere.

## Tests and settings that change

- New: every check of this repository.
- Changed: none.

## Log

- 2026-12-24: built by three builders side by side (API with the client, shop front, admin), each in its own folder, after one shared install.
- 2026-12-24: the API refuses a browser call from the admin unless `CORS_ORIGINS` names the admin's address. `apps/api/.env.example` shows the value for local work.
- 2026-12-24: the API's CORS answers allow only GET, HEAD and POST. Set the methods when the first PATCH, PUT or DELETE route arrives.
- 2026-12-24: `next dev` writes `apps/storefront/AGENTS.md` at each start. It is kept, with our own lines above its block (plan 08).
- 2026-12-24: the lint files, the settings and the style file were written in the owner's own window (ticket 001). The whole code was reformatted once, in one commit.

## Proof

On a fresh clone of commit `8a5ff32`: `pnpm install --frozen-lockfile` ended with 0, and `pnpm verify` printed
`verify: PASS all 7 stages (79.1s)`.
