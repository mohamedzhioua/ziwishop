# 0026. Releases and tags

- **State:** Accepted ([owner decision 0007](../client-decisions/0007-what-was-recommended.md)). It changes one line of 0019: the server runs a tag, not `main`
- **Date:** 2026-12-25
- **Rests on:** [owner decision 0006](../client-decisions/0006-one-structure.md), point 3; plan 11; decision 0019

## Context

The owner asked for "a release and tag so when we finish the full plan realeease and tag it". The project stood at 0.0.0
without a tag. The release tool was there from the start, but it gave its number to two of the five packages, and decision
0019 lets the server take whatever is on `main`.

## Decision

- **One number for all five packages**, given by hand. It comes from the roadmap: a finished step raises the middle number,
  a repair the last one.
- **0.x until the last step**, then `v1.0.0`.
- **A tag never moves.** A mistake gets the next small number.
- **The server runs only a tag**, from its first day on. Its first tag already holds the sign-in of staff. While plan 07 is
  built, a slice that the server needs gets the next small number after `v0.7.0`, like a repair.
- **An agent prepares a release, the owner makes it.**

## Other options, and why not

- **The number from the commit messages:** the tool can do it, but then a number says nothing about the step of the roadmap.
- **A number for each app:** the three apps and the contract change together, and nobody could say which fit.
- **The server takes `main`:** there would be no name for what runs, and no name to go back to.

## What follows

Going back means starting the tag before. That works only while a migration adds and never removes (0022). GitHub accepts
nothing on `main` that it has not checked, so the commit of a release goes over a branch of its own first; nobody has tried
that here before `v0.1.0`. When this record is accepted, the state line of 0019 says so.
