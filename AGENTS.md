# ZiwiShop: how to work here

ZiwiShop is the online clothes shop **ZIWI** and its admin: one API that holds the rules, a shop front, an admin.
The owner decides what is built and approves every plan. This file is for every AI agent; `CLAUDE.md` only
imports it.

## Commands

Run from the repository root. Each one below ran and passed on 2026-12-24, except `lint` (see "Known gaps").

| To                                     | Run                                                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Install                                | `pnpm install`                                                                                         |
| Install the git hooks (once)           | `pnpm run hooks`                                                                                       |
| Check everything                       | `pnpm verify`                                                                                          |
| One stage                              | `pnpm run format:check` / `secrets` / `lint` / `typecheck` / `build` / `test` / `contract:check`       |
| One app                                | `pnpm --filter @ziwishop/api run test` (also `storefront`, `admin`, `api-client`)                      |
| Format                                 | `pnpm run format`                                                                                      |
| Write the contract after an API change | `pnpm --filter @ziwishop/api run openapi:emit`, then `pnpm --filter @ziwishop/api-client run generate` |
| Run the API                            | `pnpm --filter @ziwishop/api run dev` (port 3001)                                                      |
| Run the shop front                     | `pnpm --filter @ziwishop/storefront run dev` (port 3000)                                               |
| Run the admin                          | `pnpm --filter @ziwishop/admin run dev` (port 5173)                                                    |

`build` runs before `test` in `verify`: the shop front's test starts the built app.

## How to work

1. Read `work/HANDOFF.md`, then the plan you were asked to build in `work/plans/active/`.
2. **Build nothing from a plan whose `Approved:` line is empty.** Only the owner fills that line.
3. Build one slice at a time. A slice ends with `pnpm verify` green.
4. Write the plan's "done means" lines as failing tests first.
5. Report what you ran and what it printed. Say what you did not check.

## Rules the code cannot show

1. **Only what was asked.** An idea of yours goes into your report under "Suggested, not done". Why: the owner decides the scope.
2. **Rules about prices, stock and orders live in the API.** The fronts show and ask. Why: one place to get them right (decision 0001).
3. **The fronts call the API only through `@ziwishop/api-client`.** Why: the contract check then catches a drift (decision 0008).
4. **Money is a whole number of the smallest coin plus a currency.** Never a float. Why: decision 0009.
5. **The variant is what is sold and stocked.** Never put a stock number or a price on a product. Why: decision 0009.
6. **Lower stock with one SQL statement that has a condition.** Never read, compute, write. Why: two buyers at the same moment.
7. **Use the words of `docs/glossary.md`.** "Bag", not cart. Why: the owner, the admin and the code must mean the same thing.
8. **Plain English in docs and messages to the owner.** Short sentences, no jargon. Why: everyone must be able to read them fast.
9. **The look comes from real shops.** Change it only from pictures of real shops, named (`docs/design/atelier.md`). Why: the owner rejected an invented look.
10. **CSS uses start and end, never left and right.** Why: Arabic may come (question Q5).
11. **Nothing on a page may look clickable and do nothing.** Why: a skeleton must stay honest.
12. **A costly choice gets a decision record** (the `record-decision` skill). Why: the next person sees the reason.

## Limits

- The admin has no sign-in until plan 07. Never deploy it or expose it.
- No `.env` file is committed; only `.env.example`. The commit hook refuses one.
- Every dependency is an exact version, at least one day old. pnpm refuses a younger one and runs no install script that `pnpm-workspace.yaml` does not name.
- A commit message follows conventional commits; the hook checks it. Never commit with `--no-verify`.

## Ask first

- Adding, removing or updating a package.
- Changing `scripts/verify.mjs`, `scripts/staged.mjs`, `lefthook.yml`, `pnpm-workspace.yaml`, or any lint, format or TypeScript config.
- Pushing, tagging, opening or merging a pull request, deploying.
- Deleting or rewriting a decision record, a plan or a file under `docs/research/`.
- Anything that touches real payments, real customer data or a production database.

## Known gaps (2026-12-24)

- `pnpm verify` stops at `lint`: the lint config files of `apps/api` and `apps/storefront` do not exist yet. Ticket `work/tickets/open/001-files-the-hook-blocked.md` holds their content.
- No database yet (plan 01).

## Docs for the installed versions

Versions here are newer than most training data. Read the maker's docs before writing config or framework code.

- Next.js: `apps/storefront/node_modules/next/dist/docs/` (the docs of the installed release).
- TanStack Router: `apps/admin/node_modules/@tanstack/react-router/skills/`.
- Every other tool, with its `llms.txt`: `docs/reference/agent-material.md`.
- Which version and why: `docs/reference/versions.md`.

## Where things are

`docs/README.md` (the why), `work/README.md` (the what next), `docs/CODEBASE_MAP.md` (the code).
