# 0011. Background work: pg-boss

- **State:** Accepted: test 3 of decision 0005 passed on 2026-12-26
- **Date:** 2026-12-24
- **Rests on:** `research/03`, C8

## Context

Some work in a shop is due when nobody has a page open. A sale ends, or the payment company has to be asked what became
of a payment that hangs (`research/03-architecture-and-build.md`, C4 and C8). Whether pg-boss, a tool for such work,
goes with the newest Prisma was one of the things we could not check (same report, "Could not verify").

## Decision

Work that happens after a request (e-mails, freeing promised stock when a checkout is left, payment follow-ups)
runs as pg-boss jobs stored in PostgreSQL. A job is created in the same transaction as the order it belongs to,
so there is never an order without its e-mail job or a job without its order. The jobs run inside the program of the API
until they get in the way there.

## Other options, and why not

- **BullMQ with Redis:** a second system to run, and a job cannot share the order's transaction.
- **No queue, do it in the request:** a slow mail server would slow or fail a purchase.
- **A program of its own from the first day:** one more to run and to watch, on a server that already carries live sites (0019).

## What follows

pg-boss 12.43.0 wrote a job in one transaction with an order, through Prisma 8. Nothing is installed yet; the first job arrives in step 3. The jobs sit behind one small interface, which plan 03 builds in
its slice 5. So they can move into a program of their own, or to another tool, when traffic asks for it.
