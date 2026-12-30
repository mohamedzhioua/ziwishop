# 006: Nobody waits without a limit, and the shop always gets an answer

Asked: nobody, found by two readers on 2026-12-30, in slice 24 of plan 02

Needs: none. It has to be done before anything is online.

Branch: 006-long-waits

## The request, word for word

Nobody asked. Two fresh readers went through the import of a file with products. It holds each product that it changes until
it is over, a minute or longer. Whoever saves one of these products meanwhile waits.

1. **A save waits for a lock without a limit,** and it keeps one of the ten connections to the database while it waits. So an
   import and about nine waiting saves leave none for the shop: it cannot show a list of products any more. Repair: a
   `lock_timeout` in `Database.save` (`apps/api/src/database/database.ts`), and an answer that people understand, such as
   "Somebody else is saving this at the moment. Nothing was saved. Try again in a minute", in three languages.
2. **The import has no time limit in the API itself.** The minute is only that of the admin, and the API ends the work when
   it sees that nobody waits for it any more. Repair: a limit in `products-import.service.ts` too. After it nothing is kept.

Points 3 and 4 were smaller. They are now [ticket 008](../backlog/008-what-a-file-changes.md).

## Done when

- A test holds the row of one product, sends ten saves of it and asks `GET /api/shop/products`: the shop answers at once, and
  each save says after a short time that somebody else is saving.
- A test shows that an import above its time limit ends by itself and keeps nothing.

## Where it stands

Done. A fresh reader went through it, and repairs followed.

- A save that waits 4 seconds for another is given up, keeps nothing and is not done again: 503, `/problems/being-saved`. The
  admin says it in three languages, and what was typed stays.
- **That limit alone was not enough.** While ten saves waited, the shop waited up to 3.7 seconds with them. So saves have ten
  connections of their own, and a question of the shop never stands behind one.
- `lock_timeout` was not enough either: one of ten saves took 8 seconds. In a queue a row takes two locks, and PostgreSQL
  counts each by itself. So for a form the whole statement has the limit.
- That one counts each statement. A delivery that waited 3 seconds for one size and 3 for another was kept after the admin had
  given it up. So a form also has 4.5 seconds for all of it.
- The import waits at most 10 seconds for one product, and has 65 seconds for all of it.

## Proof

Every check of `pnpm verify` on `3b27ede`, 2026-12-30: green. API `Tests  644 passed (644)`, admin `Tests  811 passed (811)`,
shop front `pass 97`, `fail 0`. The proof of this ticket is `test/long-waits.test.ts`.

Measured with ten saves of one product that is held: before, the shop answered 500 after 5 seconds. Now it answers in 64 to 172
milliseconds, and each save is told after 4.1 seconds.
