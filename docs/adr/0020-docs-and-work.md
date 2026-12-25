# 0020. The shape of docs and work, kept true by scripts

- **State:** Accepted
- **Date:** 2026-12-24
- **Rests on:** [owner decision 0005](../client-decisions/0005-build-the-starter.md); the folders of his other projects; the starter base of the zhioua-os plugin; the architecture page he approved, part 3

## Context

After the first day the repository held 17 decisions and seven plans, and all seven steps of the roadmap were still to
be built ([plan 00](../../work/plans/done/00-foundation.md)). The owner saw its folders on the architecture page and
answered: "recheck the structure especially the docs and work they must be advanced"
([owner decision 0005](../client-decisions/0005-build-the-starter.md)).

## Decision

- `docs/` answers one question per page, and `docs/README.md` is the table from question to page. A page has a kind (a decision, a rule, steps to follow, a value to look up) and a limit on its length.
- `work/` holds what is asked, planned and done, one file each. **The folder a file is in is its state.** Nobody types a state.
- Two pages are written by a script and never by hand: `docs/CODEBASE_MAP.md` and `work/INDEX.md` (`scripts/map.mjs`).
- Two checks refuse what is not true any more: `scripts/check-docs.mjs` (links, names, empty pages, sizes, the borders between parts) and `scripts/check-work.mjs` (approval, proof, a test for each need that is done, changed judges).
- Each app and package has a `README.md` with five headings; each app also has an `AGENTS.md` for the agents that work in it.

The scripts come from the starter base of the zhioua-os plugin and were adapted from one app to three.

## Other options, and why not

- **The smaller tree of the first day:** pages written by hand went stale within a day (the ticket list, the code map).
- **A typed work log:** in another project of the owner it passed 1,900 lines, and nobody could find anything in it.
- **A wiki or a project tool outside the repository:** agents and people would have to look in two places, and it does not change with the code.

## What follows

A commit writes the two generated pages by itself. The checks are judges: changing one needs a line in an approved plan
and the owner's yes. When a rule refuses right work twice, [how to grow](../how-to/grow.md) says what to do.
