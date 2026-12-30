# 006: Nobody waits without a limit, and the shop always gets an answer

Asked: nobody, found by two readers on 2026-12-30, in slice 24 of plan 02

Needs: none. It has to be done before anything is online.

Branch:

## The request, word for word

Nobody asked. Two fresh readers went through the import of a file with products. It holds each product that it changes until
it is over, a minute or longer. Whoever saves one of these products meanwhile waits.

1. **A save waits for a lock without a limit,** and it keeps one of the ten connections to the database while it waits. So an
   import and about nine waiting saves leave none for the shop: it cannot show a list of products any more. Repair: a
   `lock_timeout` in `Database.save` (`apps/api/src/database/database.ts`), and an answer that people understand, such as
   "Somebody else is saving this at the moment. Nothing was saved. Try again in a minute", in three languages.
2. **The import has no time limit in the API itself.** The minute is only that of the admin, and the API ends the work when
   it sees that nobody waits for it any more. Repair: a limit in `products-import.service.ts` too. After it nothing is kept.
3. **Smaller: the first press shows only three numbers:** new products, new sizes and changed products. A price that would
   change is not shown, also when an old file would put an old price back. Repair: say how many prices change, or show them.
4. **Smaller: the id of a product in the shop's answer tells when it was made,** because its first part is a moment
   (`uuidv7()`). Decide whether that may be known. If not, leave the id out, or give the shop another one.

## Done when

- A test holds the row of one product, sends ten saves of it and asks `GET /api/shop/products`: the shop answers at once, and
  each save says after a short time that somebody else is saving.
- A test shows that an import above its time limit ends by itself and keeps nothing.
- Points 3 and 4 are done, or the owner said no to them.

## Where it stands

Nothing is begun.

## Proof

_The command that shows it works, and the line it printed._
