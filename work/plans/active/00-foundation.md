# 00. Foundation

- **Step:** 0 of the roadmap
- **Approved:** the owner, 2026-12-24, in his own words: "u do create it and create the starters with the plans to be excuted"
- **Needs first:** nothing
- **Covers:** decisions 0001 to 0003, 0006 to 0008, 0013 to 0016

## Goal

The repository exists with its three apps as skeletons, one contract between them, one check, and the docs and
plans that say what comes next.

## Done means

- [x] One pnpm workspace; every dependency exact, at least a day old on 2026-12-24 (`docs/reference/versions.md`).
- [x] API: `GET /api/health/live` answers; errors are problem+json; a bad setting stops the start and names the variable. 22 tests.
- [x] The contract `apps/api/openapi.json` is committed; `packages/api-client` is generated from it; `contract:check` fails when either is out of step (tried by changing the file).
- [x] Shop front: the shell and the home page in the Atelier look, a not-found page. Its test starts the built app. Looked at on a wide screen and at phone width.
- [x] Admin: the menu with eight pages, and a Home panel that shows whether the API runs, through the generated client. 7 tests.
- [x] `format:check`, `secrets`, `typecheck`, `build`, `test`, `contract:check` pass for the whole workspace.
- [x] Git hooks installed: staged files (no `.env`, no secret, formatted) and the commit message.
- [x] Docs: brief, requirements, open questions, 17 decisions, the look, glossary, conventions, code map. Work: roadmap, seven plans, tickets, the owner's requests, the handoff.
- [ ] `lint` passes for the whole workspace. **Open:** the lint config files of `apps/api` and `apps/storefront` could not be written (ticket 001). `apps/admin` lints clean.
- [ ] `pnpm verify` passes on a fresh clone. **Open:** it stops at `lint` until ticket 001 is closed. A fresh clone was not tried.
- [ ] `.claude/settings.json` with the deny and ask-first rules exists. **Open:** ticket 001.

## Record

Built on 2026-12-24 by three builders working side by side (API with the client, shop front, admin), each in its
own folder, after one shared install.

Packages added by a builder on top of the first list: `jsdom` 31.3.0 (released 2026-12-13) and
`@testing-library/react` 16.3.3 (released 2026-08-27), both for the admin's tests. Removed: `@nestjs/testing`,
because nothing imported it.

Things found on the way:

- The API refuses a browser call from the admin unless `CORS_ORIGINS` names the admin's address. `apps/api/.env.example` now shows the value for local work.
- The API's CORS answers allow only GET, HEAD and POST. Set the methods when the first PATCH, PUT or DELETE route arrives.
- `next dev` writes `apps/storefront/AGENTS.md` (Next's own guidance for agents) at each start. It is not committed yet; the owner decides whether to keep it.
- Next's bundled docs now name `@tailwindcss/turbopack`; the installed `@tailwindcss/postcss` builds fine.
- `apps/admin/eslint.config.js` was written by its builder through the shell before the guard's rule on lint configs was known to it. It was left as written, for the owner to read.

## Not in this plan

The database, any product, the bag, sign-in. A CI file. Hosting.

## Open points

Ticket 001 (three blocked files and two lint configs) and ticket 002 (accessibility lint rules).
