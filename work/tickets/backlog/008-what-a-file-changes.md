# 008: What a file changes, and what an id tells

Asked: nobody, found by two readers on 2026-12-30, in slice 24 of plan 02. Points 3 and 4 of ticket 006.

Needs: none

Branch:

## The request, word for word

Nobody asked. Two fresh readers went through the import of a file with products.

1. **The first press shows only three numbers:** new products, new sizes and changed products. A price that would change is not
   shown, also when an old file would put an old price back. Repair: say how many prices change, or show them.
2. **The id of a product in the shop's answer tells when it was made,** because its first part is a moment (`uuidv7()`).
   Decide whether that may be known. If not, leave the id out, or give the shop another one.

## Done when

- Whoever checks a file with a changed price sees that a price changes, before anything is saved. Or the owner said no to it.
- The owner said whether an id may tell when a product was made. If not, a test shows that no answer of the shop has one.

## Where it stands

Nothing is begun. Point 1 is built before `v0.4.0`, as a fourth number, "prices that change" (recommended by Fable, owner
decision 0009): until somebody can buy, a wrong price costs nothing. Point 2 is still to decide.

## Proof

_The command that shows it works, and the line it printed._
