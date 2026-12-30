# 009: A check is not red only because the laptop is busy

Asked: nobody, found again and again when a push ran beside other work; Fable recommends point 1 (owner decision 0009)

Needs: none

Branch:

## The request, word for word

Nobody asked. The push runs every check in a hook, and some tests have a limit that a busy laptop passes:

1. **The tests of the guard.** The guard gives up after 5 seconds and refuses. When only the time ran out, a test that is not
   about that limit sends its call once more, and prints that it did. The guard stays as strict.
2. **"keeps nothing when whoever sent the file has gone before the end"** in `D3-import-export` waits one second for the next
   file to be taken. On 2026-12-30 it was red once in a full run and green in seven runs after it.

## Done when

- Point 1: `scripts/test/guard.test.mjs` does so, and stays red when the guard says something else than `timeout`.
- Point 2: the test waits longer for the same answer. It is a test of a need, so the owner's yes to that stands here first.

## Where it stands

Nothing is begun.

## Proof

_The command that shows it works, and the line it printed._
