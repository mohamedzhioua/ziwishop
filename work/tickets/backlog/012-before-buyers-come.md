# 012: What readers saw coming when people buy

Asked: nobody; two fresh readers of slice 3b of plan 03 found it on 2026-12-30, and the master decided what is built

Needs: 03-buying

Branch:

## The request, word for word

Nobody asked. The purchase is right as it is. These points come with names, addresses and e-mails, and each belongs to a slice
of [plan 03](../../plans/done/03-buying.md). Whoever builds that slice reads them here first.

## Done when

**With slice 5** (contact and address):

- [x] They stand in a table of their own, so that they can be erased while the order stays. Older orders have none.
- [x] The same key with another address: the answer says that the order is there already, with its number and the first address
      in place. Today the buyer would think that the second address counts.
- [x] PostgreSQL writes a refused row into a log of its own. `compose.yaml` sets `log_error_verbosity=terse`, and somebody reads
      that log after a refused address.
- [x] Each field has a short limit and takes no line break and no other control sign.
- [x] The answer to a second press stays: number, lines, total. No name, no address, no e-mail.
- [x] After a reload the API names the last order of this browser in this country, for one day: the number alone. It needs an
      index on the fingerprint and the time, and the README of `order` gets that exception.
- [x] The fingerprint on an order may be empty. The nightly job of slice 6 empties it after 30 days, so that nothing ties the
      orders of one browser together for years.

**With slice 7** (the e-mail):

- [x] No name that somebody typed stands in the subject or in the greeting. Mail programs make a link of plain text, and
      anybody can type the address of a stranger.
- [x] A name or a town can hold a sign of direction that nobody closed, and it turns what follows on the line. So whoever
      shows one closes it off: `<bdi>` in HTML, U+2068 before it and U+2069 after it in plain text. In an e-mail the two
      signs stand in the HTML too, because Gmail and Outlook take `<bdi>` out.
- [x] An e-mail address may have letters outside ASCII, such as `mélanie@example.com`. When the mail server refuses it, the
      history says "given up". It is not tried without end.
- [x] A name or a street can be a web address, for a stranger to press. The e-mail breaks it, so that no program makes a
      link of it (`typed` in `apps/api/src/mail/safe-text.ts`).

**With slices 15 and 16** (the orders in the admin): a name or a town is closed off there in the same way.

**With slice 17** (notes): the e-mail of a note writes neither `mail-sent` nor `mail-given-up`. These two say what became of
the e-mail of the purchase, and each of them ends its job: a note that was sent first would keep that one from going out.

**With slice 19** (Home): an order that staff cancelled says `mail-given-up` too. So a list of buyers without an e-mail
leaves cancelled orders out.

**With plan 06** (discounts): a line with a discount says in the e-mail why it costs less. Today it only costs less.

**With slices 7, 14 and 18:** an error that comes neither from PostgreSQL nor from Prisma goes into the log whole
(`forTheLog` in `problem-details.ts`). When one can repeat what somebody typed, only its kind may go there.
Slice 7 is done: an error of the mail server becomes one that holds a code and nothing else, and no request ever meets it.

**With slice 11** (the checkout in the shop): no page of another address shows it in a frame (`frame-ancestors 'none'`).
Built with it, for every page of the shop: inside a frame a click leads from the bag to the checkout without a new answer.

**With slice 12** (follow an order): wrong tries are counted by the cleaned number, so that `k7mp3xq9` and `K7MP-3XQ9` share one
count.

**Before plan 07 opens the shop:** nginx limits `POST /api/shop/<shop>/orders/follow` by itself, for each visitor and for
all together. The count of the API stops nobody who knows an e-mail address and tries one number after the other: part 3 of [who
may do what](../../../docs/architecture/auth-flows.md) has the numbers. The shop does not open without this limit.

**Also before that:** a brake on cash orders that nobody means. 100 of them hold 3,000 pieces, and a limit on requests lets
them through. Three ways: no cash above so many unconfirmed orders, a switch for staff, or an end for orders that nobody
confirms. The third changes owner decision 0007, so the owner chooses.

## Where it stands

The part of slice 5 is built with it on 2026-12-30, and slice 6 empties the fingerprint. The rest is written down only. A job
that fails already logs its code and nothing else (`withoutWords` in `problem-details.ts`): slice 7 gets that by itself.

## Proof

_The command that shows it works, and the line it printed._
