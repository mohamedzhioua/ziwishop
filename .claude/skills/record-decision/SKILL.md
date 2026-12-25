---
name: record-decision
description: Record a decision as a numbered file. What the owner decides about the product goes into docs/owner-decisions/ in his own words, on the day he says it. A technical choice that is costly to undo (a library, a data rule, a border between modules, hosting, payment) goes into docs/decisions/, before the code that depends on it is written.
---

# Record a decision

Two kinds, two folders. Each folder holds its form, `_template.md`, and numbered records.

## The owner decided something

1. Copy `docs/owner-decisions/_template.md` to the number after the highest one, with two or three plain words.
2. Write when and where he said it, and paste his words unchanged. This repository is public: put square brackets in the
   place of a name of another client, and say so.
3. Under "Changes" begin a line with each need it changes. In `docs/requirements.md` write the new text of that need and,
   in the same line, "owner decision" with the number. A check refuses the first without the second.
4. If it answers a question in `docs/open-questions.md`, move that question to "Answered" with a link.
5. Look for what it touches: the test of the need, the code, the texts. That is new work: use the `track-work` skill.

## A technical choice is costly to undo

It is one when a package is added, replaced or removed; when the shape of data, a route or an error that others rely on is
fixed; when a rule is set that later work must follow; or when an earlier decision no longer holds. A choice that one
commit can undo needs no record.

1. Look in `docs/decisions/README.md`: is there already a record for this choice?
2. Copy `docs/decisions/_template.md` to the number after the highest one, with two or three plain words.
3. Fill every part in plain words. "Rests on" quotes the owner, or names a need or a page of the research. "It is the
   default" is not a reason. Name at least one real option and why not.
4. Write no version number as the decision: versions live in `docs/reference/versions.md`.
5. State it as `Proposed` and show it to the owner. Ask first: changing it to `Accepted`. A plan he approved that names
   the record accepts it too.
6. Add the row to `docs/decisions/README.md`.
7. Leave an accepted record as it is. When it stops holding, write a new one, and change only the state line of the old
   one: "Replaced by" and the number.

## Check

`pnpm run docs:check` passes.
