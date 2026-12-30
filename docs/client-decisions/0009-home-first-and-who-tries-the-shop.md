# 0009: Home delivery first, and who tries the shop

Who and when: the owner, 2026-12-30, in the chat, as the answer to six questions

## In the owner's words

> yeah licence name correct , yeah delivery home first ,,others ask fable to recomend for u , while for real testing when the app is finished u going to test the app urself as a real user

What the words say:

- **Home delivery comes first.** Pick-up points come later, from the list of a courier, once one is chosen.
- **No person is asked to try the admin before a release.** The AI agent that leads the work tries the finished app itself,
  the way a real user would.
- **What was still open is decided as Fable recommends.** Among it are the three tests of plan 02 that change: `AGENTS.md`
  asks for the owner's yes to that, and this is it.
- **The name in the licence is right.** The licence comes in a change of its own.

## Changes

- B4: home delivery with step 3, and pick-up points later.
- [Plan 02](../../work/plans/active/02-products-and-stock.md): its step's test is done by a browser test, and then by an agent
  that has read none of the admin's code. No person has tried it, and the text of the release says so.
- [Plan 07](../../work/plans/active/07-safe-to-open.md): the whole app is tried once as a buyer in each country and as staff.
- An agent does not show what a person finds hard to find or to understand. This page says so, so that nobody reads more into
  such a test than is in it.

## When plan 03 stops trying

Its step's test sends 50 buyers after 5 pieces. When it stays red, decision 0001 moves the core to Vendure. As Fable
recommends:

- **Three tries.** A try is one idea of how the database keeps a piece from being sold twice: the statement, the order of the
  locks, the level of the transaction or the tables. It is built whole and run until the test ends.
- **It has failed when a count is wrong after the 50 were sent:** not exactly 5 orders, a free piece left, a piece promised
  twice, a 500, or one of the 45 who does not hear `not-enough`. Inside one idea two repairs are allowed; the third red ends
  it. A run that is red once and green once is red.
- **No try** is a run that fails before the 50 are sent, because the database or the API did not start.
- **Green** means three runs in a row. The numbers of the test never change.
- **After the third idea the work stops,** shows each idea with its numbers, and asks. Moving the core is the owner's word
  alone.
