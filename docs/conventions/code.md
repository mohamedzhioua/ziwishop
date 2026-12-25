# Code

What a tool can check is checked by the tool. This page holds the rest. When a rule here can become a lint rule, move it
there and take it out here.

- Names use the words of [the glossary](../../GLOSSARY.md), so that the code and the owner say the same thing. "Bag", not
  cart. "Variant", not item.
- TypeScript everywhere, strict. No `any` without a comment that says why.
- Each part has one job. A part that needs "and" to say its purpose is two parts.
- A rule about prices, stock or orders lives in the API. The shop front and the admin show and ask; they do not decide.
- The fronts call the API only through `@ziwishop/api-client`. No address of the API is written by hand.
- Money is `{ amount: 1999, currency: 'EUR' }`: a whole number of the smallest coin and its currency. Never a float, never
  a text with a comma in it.
- Check data where it comes in: a request, a form, a file, an answer from another program. Inside, trust the types.
- Read the settings in one place, once, at the start: `apps/api/src/config.ts`. A bad one stops the program there, by its
  name.
- Let an error go up to the one place that turns it into an answer: `apps/api/src/problem-details.ts`. Do not catch one
  only to hide it.
- Before you write something new, look in [the map](../CODEBASE_MAP.md) for the part that already does it. Use it; do not
  copy it.
- A comment says why, not what.
- Make the smallest change that does the work. Another idea goes to the owner or to `work/ROADMAP.md`.

## Commits

- One purpose per commit, with a message such as `feat(api): ...`, `fix(storefront): ...` or `docs: ...`. A hook checks its form.
- Work that has a ticket or a plan ends its messages with a line that names it: `Work: plan-08` or `Work: ticket-002`.
