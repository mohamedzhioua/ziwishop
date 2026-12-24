# Work

What is being built, in which order, and what is done. `docs/` says why; this folder says what next.

| Where           | What it holds                                            |
| --------------- | -------------------------------------------------------- |
| `roadmap.md`    | The seven steps, each with the test that ends it         |
| `plans/active/` | One plan per step or slice, waiting or in work           |
| `plans/done/`   | Finished plans with their record                         |
| `tickets/`      | Small things found on the way: a bug, a gap, a follow-up |
| `requests/`     | The owner's requests, word for word, by date             |
| `HANDOFF.md`    | Where the work stands today, for the next session        |

## How a plan moves

1. A plan is written from `docs/requirements.md` and the decisions. It says what "done" means as tests that can fail.
2. The owner reads it and fills the `Approved:` line. **Nothing is built from a plan whose `Approved:` line is empty.** An agent never fills it.
3. The plan is built slice by slice. Each slice ends with `pnpm verify` green.
4. When every "done means" line passes, the plan moves to `plans/done/` with a short record: what was built, the checks run, what was left out.

A plan is written at the level of what the shop must do. Technical detail is decided when the slice is built,
from the makers' docs of that day.

## How a ticket moves

`tickets/open/` → `tickets/closed/`. Each ticket is one file from `tickets/_template.md` and one row in `tickets/INDEX.md`.
