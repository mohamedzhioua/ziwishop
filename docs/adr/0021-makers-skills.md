# 0021. The makers' skills, in each app

- **State:** Accepted
- **Date:** 2026-12-24
- **Rests on:** the owner's words "make sure to add to each repo or repo the skills that are needed and their library or framework provide" ([owner decision 0005](../client-decisions/0005-build-the-starter.md))

## Context

The releases used here are newer than what an AI agent remembers ([versions and guides](../reference/docs-sources.md)).
Some makers of our tools write instructions for agents, and others have none
([the makers' skills](../reference/agent-skills.md)). On the first day these instructions were only written down in a
list, and none had been added (0016).

## Decision

A skill is a folder of instructions that an agent opens when the work calls for it. Each app holds the skills that the
makers of its tools publish and that its next steps need.

- They are **copied unchanged**, with the maker's licence beside them, into `.agents/skills/` of the app (Codex) and `.claude/skills/` (Claude Code).
- Each one was **read whole before it went in**, like a package. [The list](../reference/agent-skills.md) names its source, its commit, its licence, and what was left out and why.
- A maker writes for everyone. Where his advice differs from our rules, **our rules win**, and the `AGENTS.md` of the app says so in lines that begin with "Here:".
- A skill that runs a program, opens an account or installs something when it loads does not go in.

## Other options, and why not

- **The makers' install commands (`npx skills add ...`):** they run a program of the day and bring whatever is newest, unread.
- **Only pointing to the copies inside the packages:** only one maker of ours ships them there, and an agent does not find them by itself.
- **All skills at the root:** an agent on the admin would then load the advice for the API.
- **pnpm's own links:** pnpm can link the skills that a package brings. It links them into the root folder only, so an agent would load them for every app, and the skills of a later version would come in unread. It is switched off in `pnpm-workspace.yaml`.

## What follows

A copy grows old. When a package of an app is updated, its skill is read again and copied again in the same commit. Codex
sees the skills of an app only when it is started in that app's folder: `AGENTS.md` says so.
