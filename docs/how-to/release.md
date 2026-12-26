# Make a release

A release gives a finished step a name that never changes: one number in all five packages, a list of what changed, and a
tag. An agent prepares it and stops. **The lines below are the owner's.** The reasons are in
[decision 0026](../adr/0026-releases-and-tags.md).

## When, and which number

At the end of a step, or for a repair. [The roadmap](../../work/ROADMAP.md) names the number of each step; a repair raises
the last number by one, and so does a slice of step 7 that the server needs. Always type the number, and type it without a
`v`: `v0.2.0` would give the tag `vv0.2.0`, and without a number the tool picks one by itself.

## Before

1. GitHub is green for `main`: `gh run list --branch main --limit 1`.
2. `git status --short` prints nothing.
3. `git fetch`, then `git status` says that `main` is up to date with `origin/main`. A commit that GitHub does not know yet
   would ride along to the branch `release`. If it changes a check, GitHub refuses it there, because no plan belongs to
   that branch.
4. The agent has rehearsed with `pnpm run release:dry 0.2.0` and shown the list of changes.
5. From the first version that the server runs, the agent has also shown that the version before still works on the new
   database: the tests of the tag before pass on it.

## The three lines

With the number of the day in place of `0.2.0`:

```sh
pnpm run release 0.2.0
git push origin main:release
git push --atomic origin main v0.2.0
```

1. The first writes the number, the contract and `CHANGELOG.md`, makes the commit and the tag, and sends nothing.
2. The second sends that commit to the branch `release`, where GitHub checks it. **Wait until it is green:**
   `gh run list --branch release --limit 1`.
3. The third sends the same commit to `main`, together with the tag. GitHub takes both or none.

Each line runs the whole check on the laptop first. That takes about six minutes each time.

`v0.1.0` came out this way on 2026-12-26: GitHub took onto `main` the commit that it had checked on `release`.

Then make the page of the release on GitHub: "Releases", "Draft a new release", choose the tag, paste the part of
`CHANGELOG.md` that belongs to it, "Publish release".

## The way back

- **The first line failed.** Once it has begun its commit, the tool goes back by itself; before that it can leave the new
  number in the files. Look with `git log -1 --oneline` and `git status`. Changed files that are left go with `git restore .`.
  If it stopped at once and said only `ERROR Error`, `main` lacks a commit that GitHub has: `git pull`, then the first line
  again. Type nothing else.
- **The first line worked, but you do not want this version, or the check on `release` is red.** Look first:
  `git log -1 --oneline` must show `chore: release v0.2.0`. On any other commit the second line below would delete real
  work. The third line is needed only when the commit was sent.

  ```sh
  git tag -d v0.2.0
  git reset --hard HEAD~1
  git push origin --delete release
  ```

- **The tag was sent.** It never moves. Repair the fault and release the next small number.
- **The version runs on the server and is bad** (from step 7 on). Start the tag before it again. That works because a change
  of the database then only adds ([decision 0022](../adr/0022-ids-and-rules-for-every-table.md)).

## What GitHub holds

Two rules, set by the owner after the first push: nothing comes onto `main` without a green check, and a tag that starts
with `v` never moves. Nobody may go around them. If GitHub refuses the third line all the same, open a pull request from
`release` to `main`, merge it with a merge commit, then `git push origin v0.2.0` and `git pull`. The tag stays on its commit.

A pull request is always merged **with a merge commit**. A squash loses the types of the commits, so the list of changes
would miss them, and it loses the line `Work: plan-NN`.
