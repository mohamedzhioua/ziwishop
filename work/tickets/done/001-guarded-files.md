# 001: Files the safety guard did not let the agents write

Asked: found by the agents, 2026-12-24, while they created the foundation

Needs: none

Branch: main

## The request, word for word

Nobody asked: the owner's safety guard stopped the agents from writing the lint files, the style file and the settings of
Claude Code. They did not go around it. `pnpm verify` stopped at `lint` until these files existed.

## Done when

- The lint files of the API and the shop front exist, and lint passes in the whole workspace.
- The style file and the settings of Claude Code exist.
- `pnpm verify` passes on a fresh clone.

## Where it stands

Done. The owner opened the guard's window himself for one hour (2026-12-24, 23:16 UTC). Written in it:

- `apps/api/eslint.config.js` and `apps/storefront/eslint.config.mjs`, as this ticket held them. All three lint files also leave the makers' skills alone.
- `.prettierrc.json`: his usual style. `.prettierignore`: generated files, and the makers' files.
- `.claude/settings.json`: the rules of this ticket, made stricter. It also blocks a tag and a release, and starts the project's own guard, `scripts/guard.mjs`.
- `apps/admin/eslint.config.js` stays as its builder wrote it: the owner chose to keep it.

## Proof

Commits `d3eabf5` and `8a5ff32`. `pnpm run lint` ended with 0; with a mistake made on purpose it ended with 1 in each of
the three apps. On a fresh clone `pnpm verify` printed `verify: PASS all 7 stages (79.1s)`.
