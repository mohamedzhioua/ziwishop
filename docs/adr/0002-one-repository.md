# 0002. One repository, a pnpm workspace

- **State:** Accepted
- **Date:** 2026-12-24
- **Rests on:** the owner's words "so i can create a repo" (one repository), confirmed on the architecture page the same day ([owner decision 0002](../client-decisions/0002-one-repository.md)); one builder works on all parts

## Context

The design has three programs that work together: an API that holds the rules, a shop front and an admin
(`research/03-architecture-and-build.md`, Recommendation). The owner had first asked for "a repo"
([owner decision 0001](../client-decisions/0001-the-recommended-design.md)) and later the same day for "starters of
needed repos" ([owner decision 0002](../client-decisions/0002-one-repository.md)). So it was open whether the three
would live together or apart.

## Decision

One repository with `apps/api`, `apps/storefront`, `apps/admin` and `packages/api-client`, as a pnpm workspace
with one lockfile and one `pnpm verify`.

## Other options, and why not

- **One repository per app:** right when different people never pull each other's code. Here one person and his agents work on all three, and a change often touches the API and a front together.
- **A build orchestrator (Turborepo, Nx):** not needed for three apps. `pnpm -r` is enough. Add one when `verify` gets slow.

## What follows

A change to the contract and its users lands in one commit. The cost: every check runs for every change, until
that gets slow.
