---
name: record-decision
description: Use when a choice is made that is costly to change (a library, a data rule, a border between modules, a hosting or payment choice), or when the owner answers an open question that changes a rule.
---

# record-decision

## Steps

1. Check `docs/decisions/README.md`: is there already a record for this choice? If yes, change that record and its State; do not write a second one.
2. Copy `docs/decisions/_template.md` to `docs/decisions/NNNN-short-name.md` with the next free number.
3. Fill it in plain words:
   - **Rests on:** the owner's words (quote them), a requirement number, or a research section. "It is the default" is not a reason.
   - **Decision:** two or three sentences.
   - **Other options, and why not:** at least one real option.
   - **What follows:** what gets easier, what gets harder, what would make us change it.
4. State: `Accepted` only when the owner said yes or the plan he approved names it. Otherwise `Proposed`.
5. Add the row to `docs/decisions/README.md`.
6. If the decision answers an open question, move that question to the Answered table in `docs/open-questions.md`.
7. If it replaces an older record, set the old one to `Replaced by NNNN`. Never delete a record.

## Do not

- Do not record what the code already shows (a folder name, a lint rule).
- Do not write a version number as the decision. Versions live in `docs/reference/versions.md`.
