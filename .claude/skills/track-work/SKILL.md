---
name: track-work
description: Keep the work folder true. Use when a request arrives, when work starts, pauses or ends, and at the end of every session, so that tickets, plans, the roadmap and the handoff say what is really going on.
---

# Track work

`work/README.md` says how work moves. These are the steps.

## A request arrives

1. Keep the owner's words, unchanged: on top of the ticket or plan that comes of them, or in an owner decision when they
   decide something about the shop.
2. If it changes what the shop must do, use the `record-decision` skill first.
3. Look in `work/INDEX.md` for work that already covers it. If there is some, add the new words to that file and go on
   there.
4. Decide: nothing, a ticket or a plan. The rule is in `work/README.md`.
5. Copy the form, give it the number after the highest one in the index, and paste the request word for word. Do not
   correct or shorten it.
6. Write what "done" means so that it can fail. What you do not know is a question for the owner. A word that an outsider
   would misread goes into `GLOSSARY.md`.
7. A plan stops here. Step 2 and the glossary wait for the owner's word; the "Done means" lines do not. Write only the plan,
   with `Needs: none yet`, the new needs in its text and the open points with your advice. Say in two sentences what it will
   do, and wait. After the owner's word do step 2 and put the numbers into `Needs:`, before `Approved:` is filled.

## Work starts

1. Make a branch with the name of the file, from `origin/main` (`git switch --no-track -c NAME origin/main`), and write it
   after `Branch:`. That of a plan starts from a commit that holds the yes. While a plan is being built, a
   ticket gets a folder of its own (`build-next`, part 3). Move a ticket to `work/tickets/in-progress/`.
2. When the file names a need, write the test of that need first, in the `acceptance` folder of the app that serves it, and
   see it fail.

## Work pauses or ends

1. Run `pnpm verify`.
2. Not finished: write under "Where it stands" what is done and what is red. In a plan, tick the finished lines and add a
   line to the log.
3. Finished: write under "Proof" the command and the line it printed, then move the file to `done/`.
4. Write `work/HANDOFF.md` again from the top, at most 60 lines: where to start, what was done, what waits for the owner,
   what to be careful about. Link the files; do not copy them.

## Several sessions at once

Each has its own branch and its own ticket or plan, and writes only in that file. Whoever merges writes the handoff.

## Check

`pnpm run work:check` names what is missing.
