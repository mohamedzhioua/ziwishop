# Contributing

Thank you for looking. The project is young and one person leads it, so two things help most: **a fault that you can show**,
and **a sentence in Arabic, French or English that reads wrong**. Please open an issue before you build something bigger.
The
[roadmap](work/ROADMAP.md) says what is planned, and work for a later step is not merged yet.

## From an idea to `main`

1. **Say what is wrong or missing** in an issue: what you did, what you saw, what you expected.
2. **Fork, and make a branch.** Set the project up as the [README](README.md) says, and run `pnpm run hooks` once.
3. **Write the test first** and see it fail. Then make the smallest change that turns it green.
4. **Correct the pages that your change makes untrue,** in the same change. A text that people see exists in Arabic, French
   and English ([how](docs/conventions/languages.md)).
5. **Run `pnpm verify`** with the database running. GitHub runs it too, then looks for unused code and for known holes in
   the packages. If it says `needs-approval`, you changed a test or a setting that only a plan may change: say so in the
   issue.
6. **Open a pull request** about one thing. Say what changes for whom, how you know that it works, and what you did not
   check.

[AGENTS.md](AGENTS.md) holds the rules that the code cannot show. They are the same for people and for agents. Where to find
things: [docs/](docs/README.md).

## Working with AI

AI is welcome here: most of this code is written with it ([how](README.md#how-it-is-built-with-ai-agents)). Three things are
asked of everybody:

- **Name it.** Say in the pull request which tool helped and with what.
- **Understand it.** You can explain each line without asking the tool again.
- **Prove it.** A test that failed before and passes now counts more than a long description.

An agent that opens this repository finds its rules in `AGENTS.md`. Claude Code also gets the guard and the settings in
`.claude/`. Please do not switch them off.

## How the project's own work moves

Small work is a ticket, big work is a plan, and both are files in [work/](work/README.md). A plan is only built when the
owner's yes stands in it with its date.

## What the git hooks do

| When            | What runs                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------- |
| Before a commit | The two generated pages are written; then style, docs' text, secrets, docs and work are checked |
| On the message  | Its form, such as `feat(api): ...`                                                              |
| Before a push   | `pnpm verify`, then a look for unused code, then a look for known holes in the packages         |

## Licence

What you send in comes under the [MIT licence](LICENSE) of the project. Its author is [Mohamed Zhioua](https://www.mohamedzhioua.com). The name stays in the
licence, in each `package.json` and at the foot of the shop.
