---
name: release
description: Prepare a release for the owner to cut. Check the tree, run the whole check and the dry run, and report the version and the lines of the change list it would write. Use when the owner asks to prepare, rehearse or check a release. The release itself, the tag and the push are the owner's.
---

# Prepare a release

You prepare; the owner releases. The owner's lines, and the way back, are on `docs/how-to/release.md`. In Claude Code the
rules and the guard refuse the first two acts below and ask about the third. They hold for every agent:

- Never run `pnpm run release`.
- Never make, move or push a tag.
- Never push without the owner's word.

## Steps

1. **The number.** It comes from `work/ROADMAP.md`: the version of the step that was finished, or the next small number for a
   repair, or for a slice of step 7 that the server needs. It is always given by hand and without a `v`.
2. **The starting point.** The branch is `main` and `git status --short` prints nothing. Run `git fetch`: `git status` then
   says that `main` is up to date with `origin/main`. `gh run list --branch main --limit 1` shows a green run of that commit.
   If one of these is not so, stop and say what is in the way.
3. Run `pnpm verify`. A failure ends the preparation: report it.
4. Run `pnpm run release:dry <number>`. Read the version it would cut and the lines it would write. It only prints the
   commands that write the number into the five packages; it does not run them.
5. From the first version that the server runs, prove that the version before still works on the new database: run the tests
   of the tag before on it.
6. Read the commit messages since the last release with `git log --oneline`, and name anything that does not belong in a
   release.
7. Report to the owner: the number, the lines, the results of steps 3 to 5 and what step 6 found. Give the three lines of
   `docs/how-to/release.md` with the number in them. Then stop.

## What the owner's three lines do

The first runs the whole check again, writes the number into all five `package.json` files, writes the contract and
`CHANGELOG.md`, commits them and makes a tag. It sends nothing. The second sends that commit to the branch `release`, where
GitHub checks it. When it is green, the third sends the same commit to `main` together with the tag.

## If a release stopped halfway

Once it has begun its commit, the tool goes back by itself; before that it can leave the new number in the files. Say what
`git log -1 --oneline` and `git status --short` show, and point to "The way back" on `docs/how-to/release.md`. Putting the
tree back is the owner's to decide.
