# 0011. Background work: pg-boss

- **State:** Proposed (confirmed by test 3 of decision 0005)
- **Date:** 2026-12-24
- **Rests on:** `research/03`, C8

## Context

Some work in a shop is due when nobody has a page open. A sale ends, or the payment company has to be asked what became
of a payment that hangs (`research/03-architecture-and-build.md`, C4 and C8). Whether pg-boss, a tool for such work,
goes with the newest Prisma was one of the things we could not check (same report, "Could not verify").

## Decision

Work that happens after a request (e-mails, freeing promised stock when a checkout is left, payment follow-ups)
runs as pg-boss jobs stored in PostgreSQL. A job is created in the same transaction as the order it belongs to,
so there is never an order without its e-mail job or a job without its order.

## Other options, and why not

- **BullMQ with Redis:** a second system to run, and a job cannot share the order's transaction.
- **No queue, do it in the request:** a slow mail server would slow or fail a purchase.

## What follows

Nothing is installed yet; the first job arrives in step 3. If traffic outgrows it, the jobs sit behind one small
interface and can move.
