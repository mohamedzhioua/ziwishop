# 0016. Set-up for agents and people

- **State:** Accepted; its lines on `docs/`, `work/` and the makers' material are replaced by 0020 and 0021
- **Date:** 2026-12-24
- **Rests on:** the owner's way of starting projects; Anthropic's Claude Code guidance of December 2026 (a short instruction file, one check that passes or fails, rules without exceptions held by tools)

## Decision

- `AGENTS.md` is the one instruction file, kept under 200 lines, holding only what the code cannot show. `CLAUDE.md` only imports it, so Claude Code and Codex read the same text.
- One check: `pnpm verify`. It passes or fails.
- Rules without exceptions are held by tools: git hooks (staged files, commit message), pnpm's settings, the contract checks.
- `docs/` holds the why (brief, requirements, decisions, look, glossary). `work/` holds the what next (roadmap, plans with an approval line, tickets, the owner's requests, the handoff).
- Nothing is built from a plan whose `Approved:` line is empty. Only the owner fills it.
- No team of role agents. One is added only when the same kind of worker keeps being started with the same instructions.
- The makers' own material for agents is listed in [../reference/agent-material.md](../reference/agent-material.md) and installed when the step that uses the tool starts, after a read of what it contains.

## Other options, and why not

- **A long manual:** the owner's earlier projects showed that long manuals go stale and contradict themselves.
- **Role agents from day one:** Anthropic advises against fixed roles; the owner's newest project has none.

## What follows

A rule is added to `AGENTS.md` when the same correction happens twice, and removed when a tool starts to enforce
it.
