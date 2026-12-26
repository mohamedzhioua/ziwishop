# 10: The check on GitHub, and the plan for our server

Approved: the owner, 2026-12-24, in the chat: "go ahead write the starters repo and the plans that going to be excuted"

Needs: none

Branch: main

- **Step:** 0 of the roadmap
- **Needs first:** plan 09

## The request, word for word

> in this project we are going to be the devops as when everything finish we will host it on our vps using my domaine that iuse for my portfolio

## Goal

GitHub runs the same one check as the laptop, on every pull request and on `main`. What the server will need is written
down, with what must still be proved.

## Done means

- [x] The workflow file runs the one check on the exact Node and pnpm of this repository. It holds no secret and can only read.
- [x] It is seen green on GitHub. **This needs a push, so it waits for the owner's word.**
- [x] The decisions are written: languages (0018), our own server (0019), the shape of docs and work (0020).
- [x] The deployment page exists and names what step 7 must still prove.

## Slices

1. The workflow file.
2. The deployment page and the decisions.

## Not in this plan

- Containers, nginx, the server, backups: plan 07.
- PostgreSQL on the laptop: plan 01.

## Open points

None.

## Docs that change

- `docs/conventions/languages.md`: which language a person gets without one in the address, and what the check of the texts finds.
- `docs/design/screens.md`: the one error that the browser's console shows today.
- `docs/how-to/add-a-text.md`: the check also finds a text that cannot be read.

## Tests and settings that change

- New: `.github/workflows/verify.yml`.
- Changed: in this plan and in plan 09, which says "none" by mistake. The owner was asked on 2026-12-25, and on 2026-12-26 the answer was that they stay (owner decision 0007).
  - `scripts/check-work.mjs`, `scripts/test/check-work.test.mjs`, `scripts/test/texts.test.mjs`: they find more, and leave ordinary code alone.
  - `.secretlintignore`: the research folder is searched too.
  - The script `test` of `apps/storefront/package.json`: it also runs the tests in folders.
  - `apps/storefront/test/acceptance/S21-three-languages.test.mjs` and `apps/admin/src/acceptance/D22-three-languages.test.tsx`: more cases, none taken out.
  - `typedRoutes` in `apps/storefront/next.config.ts` is gone. The list `pathnames` and a test do its work.

## Log

- 2026-12-24: planned.
- 2026-12-25: the workflow file, the three decisions and [the deployment page](../../../docs/devops-ci-note.md) went in together with plan 08, because its pages lead to them. The three ready-made steps are pinned to the commits of their releases, read again from the makers' repositories.
- 2026-12-25: on a fresh copy the four commands of the job passed on Windows 11: install, `pnpm verify` (all 10 stages, 190.5 s with other work beside it), `pnpm run unused`, `pnpm run audit:prod`. No Linux was at hand that runs Node 24, so the first run on GitHub is also the first on Linux.
- 2026-12-25: Vite 8.4.6 was a day old, holds nine corrections and no new rule, and went into the admin.
- 2026-12-25: a fresh reader went through the work of plan 09. Nothing blocks. Five points were to be corrected and eleven were small. Corrected:
  - Shop front: an address under a language with a dot in it, or cut off in the middle of a letter, now says "not found" in that language. Before, it did so in English, or gave an error 500.
  - Shop front: it sets no cookie any more. The one of `next-intl` could lead "/" to another language than the reader's own.
  - Shop front: a test compares the list of addresses with the pages that exist.
  - Admin: it also opens, and changes its language, in a browser that refuses to remember.
  - Work check: it finds a test that is switched off by options on one line, and a second setting of Vite. A page of rows is no false alarm any more, and the text of `skip` counts as the reason.
  - Check of the texts: it reads each text the way a page does, in every plural form.
  - Two French phrases that could be misread, and four lines in the docs.
- 2026-12-25: the same reader looked at the corrections. No request that worked before fails now. Four more things were corrected: the check of the texts refused a sentence with a link in it, two forms of a switched-off test had slipped through, a wrong sign in a rare form of a text was no longer seen, and the list of changed checks above had no whole paths.
- 2026-12-25: `package.json` asks for Node 24.15 or later, because `release-it` and `jsdom` do.
- 2026-12-25: two points stay as they are and are written in [plan 07](../active/07-safe-to-open.md): the missing icon, and the size of the script for the change of language.

## Proof

On 2026-12-26, after the owner's word, on GitHub's own machine with Linux, for commit `8e9afa4`: [run 51971101444](https://github.com/mohamedzhioua/ziwishop/actions/runs/51971101444), green in 76 seconds.

- `pnpm verify` printed `verify: PASS all 10 stages (45.2s)`.
- `pnpm run unused` ended without a finding.
- `pnpm run audit:prod` printed `audit:prod CLEAN (info 0, low 0, moderate 0, high 0, critical 0)`.

The first run, for `1510470`, was red. What it found stands in the log of [plan 11](11-structure-and-releases.md).
