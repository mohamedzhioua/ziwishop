# 0017. Hosting and the server check

- **State:** Replaced by 0019
- **Date:** 2026-12-24
- **Rests on:** `research/03`, C12 and Recommendation

## Context

Nothing was hosted yet. Who would host the shop, and where, was a question that only the owner could answer (Q8 of
[the open questions](../open-questions.md)). The research had estimated what three ways to run a small shop would cost:
from about €6 to about $75 a month (`research/03-architecture-and-build.md`, C12).

## Decision

Not decided. The recommendation is one server with Coolify, or Railway, with a CDN in front: low cost, and
nothing in the code tied to one host. The code keeps to that: configuration only through the environment, no
host-specific library.

No CI file is in the repository. `pnpm verify` is the one job a server should run on every push; the note for
whoever sets it up is [the deployment page](../devops-ci-note.md). The owner's GitHub plan has a limited number of
build minutes, so adding a workflow is his call.

## Other options, and why not

- **Vercel for the shop front and a second host for the API:** simple for Next.js, but two bills and two places to look.
- **Choose now:** nothing needs a host before step 1 is done, and the country (Q1) may matter for where the server stands.

## What follows

Step 7 cannot start before this is decided. Its test: a backup is really restored.
