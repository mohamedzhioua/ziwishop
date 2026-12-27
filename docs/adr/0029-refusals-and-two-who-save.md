# 0029. Refusals, and two who save at once

- **State:** Accepted, with plan 02 (its line `Approved:`). Its third line is put right: "Everything that is wrong of one kind is named at once: first all that is not well formed, then all that a rule refuses."
- **Date:** 2026-12-27
- **Rests on:** needs D1, D3 and D23; decisions 0022, 0023 and 0024; the risks that plan 02 named

## Context

Decision 0024 gives an error a list of fields. So far only a value that is not well formed has one. A rule that says no,
such as a code that is taken, leaves the API as a 500 without a field. And when two people edit the same product, the last
save wins: the work of the other is gone, and nobody is told.

## Decision

- **A rule that says no answers 409, `/problems/refused`,** with the same list of fields as `/problems/wrong-value`. One
  function in a front puts both beside their fields.
- **What the request alone shows to be wrong stays a 400,** `/problems/wrong-value`: a text that is too long, shares
  that do not make 100, a file that is not a picture. 409 is for what clashes with what is stored.
- **Everything that is wrong is named at once,** not only the first.
- **Whatever has a form keeps a number, its version.** A save sends back the number that was opened. One statement
  compares and raises it. An old number is refused: field `/version`, code `changed`.
- **A save carries the whole thing.** A part that is missing in it, such as a colour, is refused (`changed`) and never
  deleted.
- **When two saves meet, the database refuses the second one.** The API then does that whole transaction again, at most
  three times. Now it sees the row of the other: a code is named as taken, and an address gets the next free number.
  After the third try the answer is `changed`, never a 500.

## Other options, and why not

- **Everything is a 400:** that says "not well formed", and a taken code is well formed.
- **A `type` of its own for each refusal:** the code in the list says it already, and each form would have more to do.
- **The last save wins:** work is lost in silence.
- **A lock while somebody edits:** it stays behind when a laptop is closed.
- **Reading the text of the database's error:** it is made for people, and changes with a version.

## What follows

Each new code gets a row in `docs/reference/problem-codes.md` and words in three languages, in the same commit. A form
keeps what was typed when it is refused. A part can be taken away only by saying so, with a route of its own.
