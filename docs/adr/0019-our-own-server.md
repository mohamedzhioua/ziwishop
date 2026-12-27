# 0019. Our own server, deployed from main

- **State:** Accepted. Replaces 0017. Decision 0026 changes one line of it: the server runs a tag, not `main`. 0032 adds: the list of countries is part of the code, like the languages. The environment holds what differs from one server to another.
- **Date:** 2026-12-24
- **Rests on:** [owner decision 0004](../client-decisions/0004-our-own-server.md); the architecture page he approved, part 5

## Context

Record 0017 had left open who would host the shop, and where. The owner answered the same day that we look after the
server ourselves: "we are going to be the devops" ([owner decision 0004](../client-decisions/0004-our-own-server.md)).
Nothing was hosted yet, and the one check of the project ran on the builder's laptop only (0017, plan 10).

## Decision

ZIWI runs on the owner's own server, under the domain of his portfolio, when everything else is built (step 7). It takes
the shape his portfolio already has there: containers behind nginx, deployed from the `main` branch.

- The API and the shop front are containers. The admin is plain files that nginx serves.
- PostgreSQL runs beside them and is not open to the internet.
- **The one check runs on GitHub's machines**, on every pull request and on `main`
  ([the workflow](../../.github/workflows/verify.yml)). The server never runs code from a pull request: the repository is
  public, and a stranger can open one.
- Configuration comes from the environment only, and no library is tied to a host.

## Other options, and why not

- **A platform on the same server (Coolify) or a hosted one (Railway):** decision 0017 proposed them. The owner already runs his own way on this server, and one more layer is one more thing to learn and to update.
- **Vercel for the shop front, a second host for the API:** two bills and two places to look.
- **The check on our own server:** a public repository would let a stranger's pull request run there.

## What follows

We carry what a host would carry: updates of the server, certificates, backups, and a restore that was really tried.
[The deployment page](../devops-ci-note.md) lists what step 7 must still prove. The server already carries live sites,
so its free memory and disk are checked before anything is added.
