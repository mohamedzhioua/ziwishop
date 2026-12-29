# Security

ZIWI is not finished and runs nowhere. It has no sign-in yet: whoever reaches the admin or the API can change products and
prices. **Do not put it on the internet** before step 7 of [the roadmap](work/ROADMAP.md).

## Report a security problem

Please do not open a public issue. Use **Report a vulnerability** on the
[Security page](https://github.com/mohamedzhioua/ziwishop/security/advisories/new) of the repository. Say what you did, what
happened, and on which commit. One person looks after this project, so an answer can take some days.

## What counts

- The newest state of `main` is looked after, and no older release.
- "There is no sign-in" is known and is no finding. A way around a rule about prices or stock is one, and so is a text or a
  file that makes the shop or the admin run something.

## What is done today

`pnpm verify` looks for secrets in the files. Before each push `pnpm run audit:prod` looks for known holes in the packages.
Every package has an exact version that is at least a day old.
