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
3. **Two tests, one port.** A test looks for a free port and starts its program there. In between another test can take it, and
   then the wrong program answers. On 2026-12-30 that made `main` red on GitHub.
4. **A page of the shop answers 500** in `S22-list-of-pages`, which opens about 400 pages. Red once on 2026-12-30 while three
   others worked on the laptop, green three times alone. The shop gives up on the API after 3 seconds, so time fits, but nobody
   knows: the test did not print what the shop wrote.
5. **`D5-R2-stock-history`: 24 people change the same six variants at once.** Who waits longer than 4 seconds gets a 503, which
   is right, but the test takes it for a fault. Red twice on 2026-12-30 beside other runs, green each time alone.

## Done when

- Point 1: `scripts/test/guard.test.mjs` does so, and stays red when the guard says something else than `timeout`.
- Point 2: the test waits longer for the same answer. It is a test of a need, so the owner's yes to that stands here first.
- Point 3: a helper hands over only the program that it started itself.
- Point 4: a failed test prints what the shop wrote, and the next red run says the cause.
- Point 5: it is measured how long the 24 wait on a quiet laptop. Then either the saves wait less, or the test sends a 503 again,
  as staff would. It is a test of a need, so the owner's yes to a change of it stands here first.

## Where it stands

Point 1 is done. So is point 3 for the shop front (`apps/storefront/test/shop.mjs`, with a test). The helper that starts the API,
`apps/api/test/support/running-api.mjs`, has the same gap still. Point 2 is done too: the owner said yes (decision 0010).
Point 4: it prints now (`apps/storefront/test/shop.mjs`), and on 2027-01-01 it said the cause, in another test: the shop had waited
3 seconds for the API and given up. The API had just been started again, and others kept the processor busy. Measured 12 times
at 99%: the first answer after a start takes 0.5 s in the middle and 1.8 at most (`v0.4.0`: 0.3 and 0.9). `list-pages.test.mjs` and
`product-page.test.mjs` ask once more now, as a buyer would. `S22-list-of-pages` is a test of a need and stays as it is.
Point 5: measured on 2026-12-30. This test took 1.2, 2.0 and 5.7 seconds in three runs of its file, with others at work beside it,
and 3.9 to 6.0 in the five whole runs of plan 03, the first one included. So nothing became slower: the limit is near. Best: the
test sends a 503 again, as staff would. It does so now (decision 0010).
Also seen, by reading: `countsNoPressAtOnce` in `OrderPage.test.tsx` and `OrdersPage.test.tsx` of the admin has to press within
one second after a change. On a very busy laptop it can be red with nothing broken, never green when it should be red.

On 2026-12-31 three tries to release `v0.4.0` stopped here, while other programs kept the laptop at 100%. Once the guard gave up
on a call of 16 MiB, and again when it was sent once more. Once `R3-fifty-buyers-five-pieces` had 21 answers of 503, and never
more than five orders: 0.6 s when the laptop is quiet, about 4 then. Its numbers stay as they are, so it needs a quiet laptop.
Once the first page of `SettingsPage.test.tsx` took longer than a second. The 22 files of the admin that had that limit wait
ten seconds now, as the newer ones do.

On 2027-01-01 GitHub's check of `v0.4.0` was red the other way round: its computer was too fast. `size-on-card.test.mjs` tapped
the same size again within the half second in which the shop takes a tap for the second half of a double tap. Measured with the
clock of the page slowed down: under 500 ms one tap of 8 counted, above it 8 of 8. The shop is right, so the test waits now.

Red in the whole check of 2026-12-31, and repaired: to make and to drop a database took more than a minute, one test of the list
of work took 63 s (35 s the day before), one waited for a job while its own clock stood still, and one counted the question that
opens a connection. None of these is a test of a need.

## Proof

_The command that shows it works, and the line it printed._
