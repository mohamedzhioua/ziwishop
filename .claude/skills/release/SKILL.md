---
name: release
description: Prepare a release for the owner to cut. Check the tree, run the whole check and the dry run, and report the version and the lines of the change list it would write. Use when the owner asks to prepare, rehearse or check a release. The release itself, the tag and the push are the owner's.
---

# Prepare a release

You prepare; the owner releases. In Claude Code the rules and the guard refuse the three acts below. They hold for every
agent:

- Never run `pnpm run release`.
- Never make or push a tag.
- Never push without the owner's word.

## Steps

1. Check the starting point: the branch is `main` and `git status --short` prints nothing. If not, stop and say what is in
   the way.
2. Run `pnpm verify`. A failure ends the preparation: report it.
3. Run `pnpm run release:dry`. Read the version it would cut and the lines it would write.
4. Read the commit messages since the last release with `git log --oneline`, and name anything that does not belong in a
   release.
5. Report to the owner: the version, the lines, the result of step 2 and what step 4 found. Then stop.

## What the owner then runs

`pnpm run release` runs the whole check again, writes the version into `package.json` and into the API's own package,
writes the contract and `CHANGELOG.md`, commits them and makes a tag. It pushes nothing: pushing the branch and the tag is
a second act of the owner's.

## If a release stopped halfway

It can leave changed files behind, and the following try then refuses a tree that is not clean. Say what
`git status --short` shows. Putting the tree back is the owner's to decide.
