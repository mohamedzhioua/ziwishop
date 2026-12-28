# 00: name of the work

Approved:

Needs: S0, D0

Branch:

`Approved:` holds the owner's own yes, with a name and a date. Until then nothing here is built. It stays one line, at the
start of a line, once in the file. Replace every line in italics. When each item is ticked and the proof is written,
move this file to `work/plans/done/`.

- **Step:** _the step of the roadmap_
- **Needs first:** _which plan or answer must be there before this starts_

## The request, word for word

> Paste the message here, unchanged.

## Goal

_One or two sentences: what the shop can do after this plan that it could not do before._

## Done means

Tests that can fail, written before the code. Each names the need it serves.

- [ ] _What can be seen or run when it is done._ (S0)

## Slices

Small pieces, each ending with `pnpm verify` green. The shop front, the API and the admin parts of one thing go together.

1. _The first piece._

## Not in this plan

- _What a reader might expect here, and where it is instead._

## Open points

1. _A question for the owner that changes this plan, with a suggested answer._

## Docs that change

- _Each page that this work makes untrue: its whole path in backticks, a folder with a slash at its end. Or: none. The
  plan cannot be closed while one of them is as it was._

## Risks

- _What can go wrong, how we would see it, and what we do then. Or: none._

## Tests and settings that change

- New: _for each need, the name of its test and the sentence it proves._
- Changed: _each test of a need and each setting of the checks that exists and will change: its path, from what, to
  what. Or: none._

## Log

- _A date and one line: a decision, a surprise, a try that failed._

## Proof

_The command that shows it works, and the line it printed._
