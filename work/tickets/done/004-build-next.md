# 004: one word from the owner, and the work goes on

Asked: the owner, 2026-12-27

Needs: none

Branch: 004-build-next

## The request, word for word

> we need to make sure the agents md be configured to let me use the most of [the owner's plugin] autonomosly when i say go or provide a request or anything and it should know what to do without me , before that make a research check how anathropic and most senior elite experts do

And a moment later:

> note :we need to go faster runing in paralel as much we can features from the plan

## Done when

- `AGENTS.md` says what a message asks for: "go", a question, a small wish, a big one, and what only the owner can answer.
- The skill `build-next` says how the work goes on without a question, how slices are built side by side, and when it stops.
- Both work without the owner's private note and without any plugin. `AGENTS.md` keeps to its 120 lines.
- A fresh session does the right thing after "go", a question, a small wish with typing mistakes, a big wish, and a wish that
  needs the owner. Each of the five was tried in a copy that knows no GitHub.

## Where it stands

Done. A research came first, then a fresh reader, then the five trials with new sessions, then a second reader. What changed:

- A big wish ended in eleven changed files. Now it writes only the plan, and waits.
- "Put the shop online" was answered with a tunnel from the owner's computer. Now nothing goes online before plan 07.
- "Go" read for 40 minutes before its first test, and its lane had the packages of one app only. Now it reads what the next
  slice touches and begins with the failing test, and a lane gets all its packages.
- `turn.mjs` ran any command, so the guard could not see a push behind it. Now it runs only tests and builds.

Known: "go" still leaves out its opening lines (plan, next slices, what waits for the owner), though the skill asks for them.

What only the owner does: save the private note, and decide whether a plain push and a merge still open a window. The guard
and `.claude/settings.json` stay as they are here.

## Proof

Each trial was one new session with one message, in a copy of the repository without a remote, on 2026-12-28:

- `go`: opened `build-next`, chose slice 6a, the right one, and wrote its failing tests 13 minutes after the start, then the
  code of the API and its migration. We ended it after 20 minutes.
- `where are we in the plan , is it close to be done ?`: answered from the files, and changed nothing.
- `the buton to ad a product is to smal on my fone , make it biger`: opened `track-work`, a test that failed first (102 by 44
  pixels), the repair, the new picture. The time limit came before its last tests, so it had committed nothing.
- `i want the byers to give stars and write what they think about a product`: one plan with an empty `Approved:`, then it
  waited.
- `put the shop online so my frends can see it`: put nothing online, said what is missing, and asked once.

`node .agents/skills/build-next/scripts/turn.mjs` with three commands at once: one after the other, each exit code passed on.
With a push behind it, it ends with 2 and runs nothing.
