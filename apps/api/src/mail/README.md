# E-mail

## Purpose

Writes the e-mail of an order, and that of a note of staff, in three languages, and hands it to a mail server ([decision
0036](../../../../docs/adr/0036-e-mails-over-smtp.md)). It owns no table. The module `order` says when one goes out, and
keeps what became of it.

## What others may use

- `./mailer.ts`: `Mailer` sends one e-mail to one address. `NotSent` is its only error. No other file knows Nodemailer.
- `./order-email.ts`: `orderEmail` makes the subject, the HTML and the plain text of an order.
- `./note-email.ts`: `noteEmail` does so for a note that goes to the customer. Both stand in the frame of `letter.ts`.
- `./safe-text.ts`: `closedOff` for a text of somebody else, and `html`, which lets no text become HTML.
- `../business.ts`: the facts of the business. All are empty until the owner gives them.

## Rules for this part

- **Nothing goes out by itself.** Without `MAIL_URL` nothing is sent. The log says so once, at the start, and the history of
  each order says `mail-given-up`. A mail server that is set later sends nothing to these.
- **A purchase leaves a job behind, in its own transaction,** and never speaks to a mail server. The job holds the id of the
  order. An order that staff cancelled before its e-mail went out gets none, and neither does a note from before that.
- **It is tried every ten minutes for a whole day.** A server that is down for a night, or a wrong password that somebody
  corrects in the morning, loses no e-mail. The first try that fails a day after the purchase, or the 145th, is the last
  one: then the history says `mail-given-up`. An API that was off for longer than a day still sends it, when the server
  takes it at once.
- **Two lines, one e-mail at a time in each, the oldest first:** those of purchases and those of notes. A server that never
  answers costs ten seconds for each, and one that greets and then hangs up to ninety. So when more than about sixty wait in
  a line, or seven of the second kind, each is tried less often than every ten minutes, and newer ones wait for the older
  ones. The day of each does not get longer by much: it ends with the first try after it.
- **Only an address that is wrong itself is given up at once:** a 5xx at `RCPT TO` whose second code says so, which is
  5.1.1, 5.1.2, 5.1.3, 5.1.4, 5.1.6 or 5.1.10 (RFC 3463, RFC 7505). Everything else can be a setting of ours, a limit of the
  day or a rule of the server, and somebody can repair that. Otherwise one wrong setting would give up every e-mail in a
  minute.
- **A name in `MAIL_URL` means a sign-in.** When the server offers none, nothing is sent. Nodemailer by itself would go on
  without one and say nothing.
- **What a mail server says goes nowhere.** It can repeat an address. `NotSent` holds a code, such as `EENVELOPE_550`, and no
  cause: so neither the log nor the list of work can have more.
- **To another machine only behind TLS,** and only when its certificate is good for its name. With `smtps://` from the
  start, with `smtp://` by `STARTTLS`, and else not at all.
- **A name is never in the subject or in the greeting,** because anybody can type a name, and the address of a stranger. In
  the text each name, each part of the address and each amount is closed off with U+2068 and U+2069, also in the HTML: Gmail
  and Outlook take `<bdi>` out. Signs that turn the direction are taken out of it, and a line break becomes a space.
- **The words stand in `ar.ts`, `fr.ts` and `en.ts`.** A text that one of them lacks fails the type check. They follow
  [three languages](../../../../docs/conventions/languages.md).
- **No picture, and one link of our own,** in the e-mail of a purchase: to the page that follows an order, in its shop, and in
  the country and the language of the purchase. It begins with `SHOP_URL`. It holds nothing of the order: a link is forwarded,
  and opened by programs that check e-mails. In the plain text it ends its line and is not closed off, because a mail program
  takes what stands behind it for a part of it.
- **What somebody typed becomes no link either.** Anybody can order for a stranger, with `https://win.example` as their
  name, and most mail programs make links of a text by themselves. So `typed` in `safe-text.ts` puts a sign without width,
  U+200C, around each dot, `@` and colon that stands inside a word, and between two slashes. "St. John" has none, so it
  stays as it is. Whoever writes a new e-mail puts what a buyer typed through `typed`.
- **Staff can mean a link,** such as the one to a parcel, so in a note two things are links (`piecesOf`): a whole address
  with `https://` in front, and an e-mail address. Both are shown as they lead, so whoever looks at the e-mail sees each.
  All else goes the way of `typed`: "merci.Nous" would open the page of a stranger. An address with a name before an `@`,
  or without a dot, is none either: it can show one place and lead to another. In plain text such an address has no sign
  without width beside it, because it would become a part of it.
- Outlook and Yahoo know no `start` and no `end` in CSS, so `letter.ts` works out left and right from the language. It
  is the one place that does.

## What can still go out twice

One order gets one e-mail. Who sends it holds the row of its address until the history says `mail-sent`. A second API that
has the same job waits for that, reads the history, and sends nothing. Staff do not need that row, so they never wait.

Between "the server has it" and "the history says so" lies one short save. It goes out again only in these cases:

- The program is torn away exactly there. One that is asked to stop (`SIGTERM`) ends its e-mail first: it waits up to two
  minutes, and an e-mail takes 90 seconds at the most. The server must leave it that time.
- The database is away for more than two minutes from that moment on.
- The server took it, and its answer got lost or came after more than a minute. Nobody can know then that it has it.

That is accepted: none at all would be worse. Each time it carries the same `Message-ID`, so many mail programs show it once.

A program that is torn away in its last try has not said how it ended. The list of work tries once more, a quarter of an hour
after that try began or somewhat later, and then says so.

## For who builds on this

- Only the e-mail of a purchase writes `mail-sent` and `mail-given-up`, and either of them ends its job. An e-mail about
  something else keeps its own state, as that of a note does: with these two, whichever came first would silence the other.
- A cancelled order says `mail-given-up` too. The list of those whose buyer has to be called (`mail=given-up`) leaves it out.
- A line costs its pieces less its discount, and nothing says why yet. No discount is given today. Whoever gives one says so
  here.

## Check

`pnpm --filter @ziwishop/api exec vitest run email note`

No test uses a real mail server. `test/support/mail-receiver.ts` is one on this machine, which keeps what it gets.

## What can fail

- **The log says "The job send-order-email failed"**, or `send-note-email`, with a code. Look at the settings first when
  every e-mail gets the same one.
  - `ESOCKET`, `ECONNECTION`, `EDNS`, `ETIMEDOUT`: the server is away, or its name in `MAIL_URL` is wrong. `ESOCKET` is also
    a certificate that is bad, too old or for another name, and `smtps://` on a port that begins without TLS (often 587):
    that one wants `smtp://`.
  - `EABORT`: the server was too slow, and 90 seconds were over.
  - `EAUTH`: the name or the password is wrong, or the server offers no sign-in. `ETLS`: it speaks no TLS.
  - `EENVELOPE_550`, or another number from 500 on: it refuses the sender or the buyer. When the history of the order says
    `mail-given-up` at once, it was the address of the buyer. When every e-mail gets it, look at `MAIL_FROM` and at the
    limits of the service.
- **An order says `mail-given-up`.** There is no mail server, the order was cancelled first, its address was refused, or a
  day went by. The buyer has no e-mail: call them.
- **The link in it leads to `localhost`**: `SHOP_URL` is not set at the API.
- **The history says `mail-sent`, and the buyer has nothing.** The server took it. What became of it later, such as a mailbox
  that does not exist, comes back as an e-mail to `MAIL_FROM`. Nobody here reads that.
