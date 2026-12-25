# For everyone: keyboard, screen reader, readable text

This is rule R8 of [the requirements](../requirements.md), and a duty in the European Union.

- Everything works with the keyboard, in the order it is read. The mark that shows where the keyboard is stays visible.
- The first stop on each page is "skip to the content".
- Use the element that says what it is: a link goes somewhere, a button does something, a heading is a heading.
- **Nothing looks clickable and does nothing.** What is not built yet is plain text.
- Every input has its label. An error says in words what is wrong and is read out.
- A picture that says something has an alt text in the language of the page; one that only decorates has an empty one.
- Text keeps a contrast of at least 4.5 to 1 with what is behind it. Colour is never the only sign.
- The page says its language and its direction (`lang` and `dir`), and so does a word in another language.
- What appears or changes by itself is announced, and never takes the keyboard away.

The lint rules for this do not run yet: [ticket 002](../../work/tickets/backlog/002-accessibility-lint-rules.md) says why.
Until then a person or an agent looks, and plan 07 adds an automatic check of the pages.
