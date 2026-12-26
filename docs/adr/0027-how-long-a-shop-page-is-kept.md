# 0027. How long a page of the shop is kept

- **State:** Accepted. The owner left the time to plan 01 (its open point 3)
- **Date:** 2026-12-26
- **Rests on:** need S22; decisions 0006 and 0018; the docs of Next.js 16.5.3, and trials with that version

## Context

A page of the shop asks the API for its facts. Decision 0006 left open how long the finished page is kept. The build has no
API and no database, a product can be added at any time, an unknown one must answer 404, and nothing tells the shop when
staff save.

## Decision

- **A product page is kept for 60 seconds:** `export const revalidate = 60`, with an empty `generateStaticParams`. It is made
  when it is first asked for.
- **After that time the next visitor still gets the old page,** while a new one is made. The bag and the checkout ask the API
  each time.
- **An unknown product answers 404.** No `loading.tsx` and no `<Suspense>` stands above a page that can answer so.
- **When the API is down,** a kept page opens. Any other page answers 500, is never kept, and has a button to try again.
- **A question to the API ends after 3 seconds.** Next.js asks twice before it gives up.
- **The list for search engines is never kept.** Without the API it is an error, not an empty list.

## Other options, and why not

- **The time on the question instead of the page:** a product that is taken away stays in the shop for ever (tried).
- **Cache Components:** changes `next.config.ts`, and refuses an empty list at the build (tried).
- **Nothing kept:** the shop is down whenever the API is.
- **An hour, as the makers advise:** staff would wait too long for a new price.
- **A refresh when staff save:** the shop front has no route that could take such a message.
- **An error caught inside the page:** answers 200 and is kept as if it were good (tried).

## What follows

A "not found" is kept as well: an address that somebody asked for too early needs a minute, and then one visit that makes it new.
A page that nobody opened for a day shows its old price to one visitor. A browser keeps a page that it opened or loaded ahead for
5 more minutes (`staleTimes`, a default of Next.js), so a change can reach a buyer 6 minutes late. The list for search engines
asks for all products each time, which is too slow with 2,000 of them (plan 02). Kept pages lie on the disk of the server until the next build,
those of unknown addresses too, so nginx has to limit how often one visitor may ask (plan 07).
