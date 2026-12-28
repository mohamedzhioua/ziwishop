---
name: build-next
description: Go on with the build from where the last session stopped. Find the next slices of the approved plan, build them test first, up to three side by side in lanes, commit, have finished work read by a fresh helper, and stop only where the owner is needed. Use when the message is go, continue, go on or build next and answers no question of yours, or when it asks to build a plan or a slice. Not for a question about where the work stands.
---

# Build next

One word from the owner starts this. **From there you work without asking, slice after slice and plan after plan, until a
stop named in part 7.** A slice that is done, a helper that is still at work, a long text to read: none of these is a stop.
Do not end a message with "shall I go on?".

## 1. Where the work stands

1. Read the owner's private note, `CLAUDE.local.md`, when it is there: what the owner hands over, which helpers and models to
   use, how to ask.
2. Read `work/HANDOFF.md` and `work/ROADMAP.md`. The plan to build is the first one on the roadmap that is not in
   `work/plans/done/`.
3. Run `git fetch` where there is a network, then `git status --short`, `git branch --all`, `git stash list` and
   `git worktree list`. **When the plan has a branch, its newest text and handoff are there, not on `main`.** When the
   handoff and git disagree, git is right.
4. **Work that was cut off comes first:** changes that are not committed, here or in a lane, and commits of a lane that the
   plan's branch lacks. A lane is each copy in `git worktree list` that has no branch and starts from a commit of the plan's
   branch, wherever its folder is. Read it, finish it, bring it in, and build none of its slices a second time. When its
   files change while you look, another session is building there: say so and leave it. The same for a stash and for every
   other folder. In a lane outside this project's folder the guard lets you write nothing: bring in its commits, and name to
   the owner what is not committed there.
5. **Now write this to the owner, before you open one file of the code:**

   > Plan and branch: … · Next slices: … · Side by side: … · Waits for you: … · Your note: there, or not

   Then start, without waiting for an answer. **Read only what the next slice touches,** and do not run the whole check
   first: the commit that you start from has passed it. The first thing that you write is the slice's failing test.

**What makes a tool ask comes first,** while the owner is still there: the yes to a plan that is ready, and the packages and
settings that the approved plan names for the next slices. That plan is the owner's yes for everything it names.

## 2. Only an approved plan is built

When `Approved:` is empty, get the plan ready, best while the plan before it is still being built:

1. Write the pages that its "Needs first" line names, and cut the plan into small slices that can each fail. What only the
   owner knows becomes a question.
2. Let a **fresh reader** go through it against the code: a helper that starts from the files alone and has not seen your
   conversation. Correct what is true, and say in the plan's log what changed.
3. Tell the owner in two sentences what the plan does. Write the yes after `Approved:` in the owner's own words, from the
   chat or from the note, with the date. Words that the owner gave for this plan before count, while it still does what those
   two sentences said. Without such words, ask. The guard asks the owner once more at that moment. Where no guard runs, as in
   Codex, ask before you write.
4. Fill `Branch:` in the same edit, or the work check refuses every commit. Make the branch from a commit that holds the yes.

## 3. What runs side by side

A **lane** is a second copy of the project in which one helper builds one slice, or only its admin half or its shop half.

1. For each of the next three or four slices, write down the files it will change and the slice it needs.
2. Side by side go only slices that share no file and do not need each other. All others go one after the other. For one
   slice alone make no lane: build it yourself.
3. **What several lanes need goes in first, and you do it:** tables, the API with its contract, packages, the names of new
   parts in `docs/architecture/`, new words in `GLOSSARY.md`. After that at most one lane changes tables or packages.
   **Write each lane into the handoff:** its folder, its slice, and the commit it started from.
4. Two more things fit beside a slice, because they change no code: the reader of finished slices, and the next plan.
5. At most three helpers at the same time, readers counted, unless the owner's note names another number.

A lane is made once and used again. It has no branch: the work check accepts a changed test only on the plan's own branch, or
where no branch is open. Its first command is `pnpm run secrets`: that brings the packages of all apps. A first command with
`--filter` brings only those of one app, and later checks fail for no reason of yours.

- The first time: `git worktree add --detach .claude/worktrees/lane-1 BRANCH`, also `lane-2` and `lane-3`.
- Every later time: `git -C .claude/worktrees/lane-1 switch --detach BRANCH`.
- For a small wish that arrives meanwhile, a lane with a branch of its own:
  `git -C .claude/worktrees/lane-3 switch --no-track -c NAME origin/main`, or when that lane is not there yet
  `git worktree add --no-track -b NAME .claude/worktrees/lane-3 origin/main`. Its push is `git push -u origin NAME`. A wish
  about something that the plan is just building goes into the plan instead.

A helper starts from what you write, so give it: the plan and the number of the slice, the whole path of its lane, the files
it may change, part 4 of this page, and what to hand back (the commit, what it ran and what that printed, which shared page
is no longer true, what surprised it). It works only in its lane, never pushes and starts no helper. **It changes nothing
that stands under "Ask first" in `AGENTS.md`:** in a lane no tool asks for most of it. Each of its commands begins with `cd`
into the lane, because its shell starts in the main folder again every time.

**One at a time, and only you, in the main folder:** `pnpm verify`, the running apps with their fixed ports, the pictures of
the screens, the database that people fill in. **The tests of an app and the build of the shop front take turns as well:**
each uses the whole computer, and beside another one tests go red for their time alone. So every lane, and you, start them
with `node .agents/skills/build-next/scripts/turn.mjs` in front, which waits until it is free. It takes `pnpm verify`,
`pnpm run test` and `pnpm run build`, the last two also with `--filter`, and nothing else. Start it in the background: the
wait can be long. One test file, types, lint and format need no turn. **A push runs the whole check without a turn:** let the
lanes finish their tests before it, and start no new ones until it is through.

## 4. One slice

1. Write its "done" lines as tests, and see them fail.
2. Make the smallest change that turns them green, and correct the pages that it makes untrue; in a lane, only those of its
   own part.
3. Run the checks of its app; without lanes, run `pnpm verify`. A red check is repaired, never skipped. A test that did not
   run has not passed.
4. Commit, with a line such as `Work: plan-02`. A session can be cut off at any moment, and only a commit is safe.

## 5. Bring the lanes together

1. Bring in one after the other: `git merge --no-edit COMMIT`. Do it before the lane moves on: a commit without a branch gets
   lost then.
2. Never merge by hand what a script writes. Write it again: `pnpm run map` for the index and the code map, the commands
   under "After an API change" in `AGENTS.md` for the contract and its client.
3. **When a lane changed tables,** keep its schema file and take its migration away. Write the two files again and plan the
   migration from the newest one that is in the branch now (`docs/how-to/change-a-table.md`, steps 3 to 5). Then the next
   lane.
4. Run `pnpm verify` once on the joined work, in its turn (part 3). Lanes that are green alone can be red together. Repair
   that before a new lane starts.
5. Only you write the plan, the handoff, the pages that all parts share, and a test that grows with every slice. Tick what is
   true now, and add one line for each slice to the log: the date, what was decided, what was a surprise. Commit.

## 6. A pull request, and the end of a plan

When the plan says that a pull request is due, or when every slice is built:

1. When `origin/main` has moved, bring it in. Both sides change `work/HANDOFF.md`, and in a merge with a conflict the work
   check refuses what `main` changed. So first put that file back to what the branch started from
   (`git merge-base HEAD origin/main` names the commit), commit it, and then merge. **After the merge write the handoff
   again, with the lanes.** Do the same with every other file that both sides changed: `work/INDEX.md` comes from
   `pnpm run map`, and a line in a list is added again by hand.
2. A fresh reader goes through the whole difference to `main`, against the plan: what is missing, what did nobody ask for,
   what would break. No remarks on style. Meanwhile the lanes go on; bring them in after the merge.
3. Look at each finding in the code before you act on it. Repair what is true in one round, run `pnpm verify`, and let the
   reader see the repairs once.
4. Push, open the pull request, and merge it with a merge commit when the check on GitHub is green. All three are "Ask first"
   unless the note hands them over.
5. At the end of the plan: the proof, the move to `work/plans/done/` and the handoff (`track-work`), then the `release`
   skill. Go on with the next plan. It is merged only after that release, because a release takes everything that is on
   `main`.

## 7. Stops

The owner's "stop" ends everything at once. Another message in between does not: answer it, or take it in, and go on.

Stop a slice, and go on with what does not need it, when

- the same check has failed three times: write down what you tried;
- it needs something that only the owner can give, or something under "Ask first" that neither the plan nor the note covers;
- a tool refuses. Never look for another way to the same result.

When nothing is left that can go on, commit what is green and write `work/HANDOFF.md` again. Then ask everything in one
message, in plain words: what happens, what you advise and why, and what you build until the answer comes.

A lesson about this plan goes into its log, a trap for the next session under "Careful" in the handoff, and a correction that
came twice where `docs/how-to/grow.md` says. A wish of the owner, or a fact about this machine, belongs in the private note:
propose the line, and the owner writes it.
