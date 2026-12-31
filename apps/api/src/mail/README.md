# E-mail

## Purpose

Writes the e-mail of an order in three languages, and hands it to a mail server ([decision
0036](../../../../docs/adr/0036-e-mails-over-smtp.md)). It owns no table. The module `order` says when one goes out, and
keeps what became of it.

## What others may use

- `./mailer.ts`: `Mailer` sends one e-mail to one address. `NotSent` is its only error. No other file knows Nodemailer.
- `./order-email.ts`: `orderEmail` makes the subject, the HTML and the plain text of an order.
- `./safe-text.ts`: `closedOff` for a text of somebody else, and `html`, which lets no text become HTML.
- `../business.ts`: the facts of the business. All are empty until the owner gives them.

## Rules for this part

- **Nothing goes out by itself.** Without `MAIL_URL` nothing is sent. The log says so once, at the start, and the history of
  each order says `mail-given-up`. A mail server that is set later sends nothing to these.
- **A purchase leaves a job behind, in its own transaction,** and never speaks to a mail server. The job holds the id of the
  order. An order that staff cancelled before its e-mail went out gets none.
- **It is tried every ten minutes for a whole day,** 145 times. A server that is down for a night, or a wrong password that
  somebody corrects in the morning, loses no e-mail. Then the history says `mail-given-up`.
- **An address that the server refuses for good is given up at once.** That is a 5xx at `RCPT TO`, but not one about us: 5.7
  is a rule of the server, 5.1.7 and 5.1.8 are about the sender. A wrong setting would else give up every e-mail in a
  minute.
- **What a mail server says goes nowhere.** It can repeat an address. `NotSent` holds a code, such as `EENVELOPE_550`, and no
  cause: so neither the log nor the list of work can have more.
- **To another machine only behind TLS.** With `smtps://` from the start, with `smtp://` by `STARTTLS`, and else not at all.
- **A name is never in the subject or in the greeting,** because anybody can type a name, and the address of a stranger. In
  the text each name, each part of the address and each amount is closed off with U+2068 and U+2069, also in the HTML: Gmail
  and Outlook take `<bdi>` out. Signs that turn the direction are taken out of it, and a line break becomes a space.
- **The words stand in `ar.ts`, `fr.ts` and `en.ts`.** A text that one of them lacks fails the type check. They follow
  [three languages](../../../../docs/conventions/languages.md).
- **No picture and no link.** Nothing is missing where pictures are switched off. The link to the order comes with its page.
- Outlook and Yahoo know no `start` and no `end` in CSS, so `order-email.ts` works out left and right from the language. It
  is the one place that does.

## What can still go out twice

One order gets one e-mail. Who sends it holds the row of its address until the history says `mail-sent`. A second API that
has the same job waits for that, reads the history, and sends nothing. Staff do not need that row, so they never wait.

Between "the server has it" and "the history says so" lies one short save. It goes out again only in these cases:

- The program or the computer stops exactly there.
- The database is away for more than two minutes from that moment on.
- The server took it, and its answer got lost or came after more than a minute. Nobody can know then that it has it.

That is accepted: none at all would be worse. Each time it carries the same `Message-ID`, so many mail programs show it once.

A program that is torn away in the last of the 145 tries leaves a history that says nothing about the e-mail.

## Check

`pnpm --filter @ziwishop/api exec vitest run email`

No test uses a real mail server. `test/support/mail-receiver.ts` is one on this machine, which keeps what it gets.

## What can fail

- **The log says "The job send-order-email failed"** with a code. With `ESOCKET`, `ECONNECTION`, `EDNS` or `ETIMEDOUT` the
  server is away. With `EAUTH` the name or the password in `MAIL_URL` is wrong. With `ETLS` it speaks no TLS. With
  `EENVELOPE_550` or another number from 500 on it refuses an address: look into the history of the order. When every e-mail
  gets such an answer, it refuses the sender: look at `MAIL_FROM`.
- **An order says `mail-given-up`.** There is no mail server, the order was cancelled first, its address was refused, or a
  day went by. The buyer has no e-mail: call them.
- **The history says `mail-sent`, and the buyer has nothing.** The server took it. What became of it later, such as a mailbox
  that does not exist, comes back as an e-mail to `MAIL_FROM`. Nobody here reads that.
