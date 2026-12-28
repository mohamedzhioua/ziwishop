# How work moves

Everything that is asked, planned and done is a file in this folder, so any person or AI can go on where the last one
stopped. `docs/` says why; this folder says what next. **The folder a file is in is its state: nobody types a state.**

| File                     | What it says                                                                        |
| ------------------------ | ----------------------------------------------------------------------------------- |
| [HANDOFF.md](HANDOFF.md) | Where the last session stopped, and what to open now                                |
| [INDEX.md](INDEX.md)     | Every ticket and plan with its state, and which needs are built. A script writes it |
| [ROADMAP.md](ROADMAP.md) | The seven steps, each with the test that ends it                                    |
| [plans/](plans/)         | Big work: `active/`, `done/`                                                        |
| [tickets/](tickets/)     | Small work: `backlog/`, `in-progress/`, `done/`                                     |

## Nothing, a ticket or a plan

- **Nothing**, when the commit message says all there is to know.
- **A ticket**, when one sitting can finish it. Copy [the ticket form](tickets/_template.md) into
  `work/tickets/backlog/`, or into `work/tickets/in-progress/` to start at once.
- **A plan**, when it is bigger, and always when it touches stored data, sign-in, who may see what, money, the contract
  with a payment company, a new package, the test of a need, or a setting of the checks. Copy
  [the plan form](plans/_template.md) into `work/plans/active/`.

One piece of work has one file. A ticket that turns out to be big becomes a plan: move its words there and delete it.

## The path

1. The file is called by its number and two or three words: a plan `08-docs-and-work.md`, a ticket
   `002-accessibility-lint-rules.md`. Take the number after the highest one in [the index](INDEX.md).
2. The request stands at the top, word for word.
3. **A plan waits for the owner's own yes in its `Approved:` line.** Nothing of it is built before. An agent never fills it by
   itself: it writes there only what the owner said, in the chat or in the private note, and the guard asks once more.
4. The branch has the name of the file. Each commit ends with a line such as `Work: plan-08`.
5. A plan is built slice by slice. Each slice ends with `pnpm verify` green; in a lane with the checks of its app, and
   `pnpm verify` runs after the join.
6. When everything passes, the proof goes into the file and the file goes to `done/`. A check refuses `done/` without a
   proof, or a need without its test.
7. At the end of every session the handoff is written again.

A plan is written at the level of what the shop must do. **What is costly to change is decided first,** on the pages in
`docs/architecture/`, before the owner approves the plan that needs it: tables, states, the borders between modules, the
contract, and who may do what. The rest is decided when the slice is built, from the makers' docs of that day.

## Find old work

- What was done: [the index](INDEX.md), then the file.
- Every file about a subject: `git grep -il "a word" -- work docs/adr docs/client-decisions`
- The code of one piece of work: `git log --oneline --grep "Work: plan-08"`
