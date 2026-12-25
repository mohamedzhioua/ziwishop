# 0003. The API: NestJS on Fastify

- **State:** Accepted
- **Date:** 2026-12-24
- **Rests on:** the concept page ("The engine: NestJS. One set of rules for prices, stock and orders. The shop and the admin both use it."); `research/03-architecture-and-build.md`, Recommendation

## Decision

One NestJS 12 application on the Fastify adapter. It is the only place where a rule about prices, stock or orders
lives. Errors are answered as `application/problem+json`. The environment is read once, through one Zod schema.

## Other options, and why not

- **Next.js alone (routes and server actions):** fewer parts, fair for one developer. But the admin, background work, payment messages and a possible phone app all need the same rules, outside a web page.
- **Express:** the old project used it. NestJS gives the module borders this size of project needs, and the owner's other projects use it.

## What follows

TypeScript stays on 6.0 for the whole workspace: the lint tools accept only below 6.1, and on 2026-12-21 the
NestJS maintainer advised staying on 6 (`research/03`, "The TypeScript decision").
