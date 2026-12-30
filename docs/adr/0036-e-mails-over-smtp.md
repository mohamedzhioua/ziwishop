# 0036. E-mails go out over SMTP

- **State:** Proposed. Plan 03 rests on it, and the owner's yes to that plan accepts it
- **Date:** 2026-12-30
- **Rests on:** needs B2, D9 and A1; owner decision 0008 (the project is open source); decision 0011; the pages named below,
  read on 2026-12-30

## Context

A buyer gets an e-mail with the order number, in Arabic, French or English. As we read UK law, a confirmation
on something lasting is owed at the latest with the parcel
(<https://www.legislation.gov.uk/uksi/2013/3134/regulation/16>). Whoever runs a copy of this shop has a service of their
own, or none yet. The code must not choose for them.

## Decision

- **The API hands each e-mail over by SMTP,** the way that every such service takes. Two settings say where to and from
  whom: `MAIL_URL` and `MAIL_FROM`. The first holds a password and is never committed or logged.
- **The package is nodemailer:** no package under it, no script at its install, and one address as its whole setting
  (<https://nodemailer.com/smtp>). It stands behind one small interface in `src/mail/`, with shorter waiting times than its own.
- **Without `MAIL_URL` nothing is sent.** The history of the order says so, and so does one line in the log, without a name.
- **The words of an e-mail stand in the API,** in one file for each language. The type check refuses a text that is missing
  in one of them. This is the one place where the API writes to buyers: no front is open when an e-mail goes out.
- **What a buyer typed is text, never HTML.** Each e-mail goes out as HTML, with its direction, and as plain text.

**The service is a suggestion,** and nobody needs an account before plan 07: Brevo, a French company, with 300 free e-mails a
day (<https://www.brevo.com/free-smtp-server/>). Resend gives 100 a day (<https://resend.com/pricing>), Postmark 100 a month
(<https://postmarkapp.com/pricing>). Brevo's page was read through
a search only. Not checked: where it keeps its data, and whether a free e-mail carries its sign.

## Other options, and why not

- **The package of one service:** each copy of the shop would need that one, and a change of service would be a change of code.
- **A mail server of our own:** new senders land among the unwanted, and it is one more program to guard.
- **The words in the shop front:** the API would have to ask a front for a text, and an e-mail then fails with it.

## What follows

Before the shop opens, plan 07 proves to other mail servers that our domain may send (SPF, DKIM, DMARC) and sends one to a
real address in each country. Going to another service is a change of two settings.
