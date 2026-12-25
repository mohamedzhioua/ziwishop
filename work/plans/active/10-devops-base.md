# 10: The check on GitHub, and the plan for our server

Approved: the owner, 2026-12-24, in the chat: "go ahead write the starters repo and the plans that going to be excuted"

Needs: none

Branch: main

- **Step:** 0 of the roadmap
- **Needs first:** plan 09

## The request, word for word

> in this project we are going to be the devops as when everything finish we will host it on our vps using my domaine that iuse for my portfolio

## Goal

GitHub runs the same one check as the laptop, on every pull request and on `main`. What the server will need is written
down, with what must still be proved.

## Done means

- [ ] The workflow file runs the one check on the exact Node and pnpm of this repository. It holds no secret and can only read.
- [ ] It is seen green on GitHub. **This needs a push, so it waits for the owner's word.**
- [ ] The decisions are written: languages, our own server, the shape of docs and work.
- [ ] The deployment page exists and names what step 7 must still prove.

## Slices

1. The workflow file.
2. The deployment page and the decisions.

## Not in this plan

- Containers, nginx, the server, backups: plan 07.
- PostgreSQL on the laptop: plan 01.

## Open points

None.

## Tests and settings that change

- New: `.github/workflows/verify.yml`.
- Changed: none.

## Log

- 2026-12-24: planned.

## Proof

_The command that shows it works, and the line it printed._
