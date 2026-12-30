# 012: What readers saw coming when people buy

Asked: nobody; two fresh readers of slice 3b of plan 03 found it on 2026-12-30, and the master decided what is built

Needs: 03-buying

Branch:

## The request, word for word

Nobody asked. The purchase is right as it is. These points come with names, addresses and e-mails, and each belongs to a slice
of [plan 03](../../plans/active/03-buying.md). Whoever builds that slice reads them here first.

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
- [ ] The fingerprint on an order may be empty. The nightly job of slice 6 empties it after 30 days, so that nothing ties the
      orders of one browser together for years.

**With slice 7** (the e-mail): no name that somebody typed stands in the subject or in the greeting. Mail programs make a link
of plain text, and anybody can type the address of a stranger.

**With slice 11** (the checkout in the shop): no page of another address shows it in a frame (`frame-ancestors 'none'`).

**With slice 12** (follow an order): wrong tries are counted by the cleaned number, so that `k7mp3xq9` and `K7MP-3XQ9` share one
count. nginx limits this route by itself in plan 07.

**Before plan 07 opens the shop:** a brake on cash orders that nobody means. 100 of them hold 3,000 pieces, and a limit on
requests lets them through. Three ways: no cash above so many unconfirmed orders, a switch for staff, or an end for orders that
nobody confirms. The third changes owner decision 0007, so the owner chooses.

## Where it stands

The part of slice 5 is built with it on 2026-12-30, but for one half: the fingerprint of an order may be empty, and the job
of slice 6 has yet to empty it. The rest is written down only.

## Proof

_The command that shows it works, and the line it printed._
