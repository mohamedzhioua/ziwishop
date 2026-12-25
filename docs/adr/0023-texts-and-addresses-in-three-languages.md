# 0023. Texts and addresses in three languages

- **State:** Proposed (the owner accepts it before plan 01)
- **Date:** 2026-12-25
- **Rests on:** needs D23 and S21; [owner decision 0003](../client-decisions/0003-three-languages.md); decision 0018; `research/03-architecture-and-build.md`, C2, C10 and C11

## Context

The texts of the interface have their place in the code (0018). The names and descriptions of products come from staff, in
three languages, and no page said where they are kept, what a buyer sees when one is missing, or which address a product
has. Plan 01 makes the first of these tables and the first product page.

## Decision

This is about texts from the database. A text of the interface that is missing still fails a test (0018).

- **One table of texts for each thing** (product, colour, category). Its key is the thing and the language.
- **The shop names the language** in its question and gets that one. **The admin gets all three**, to edit them.
- **A missing text shows the English one**, and the admin marks what is missing.
- **One address for each product and colour, in each language.** It is made once, from the name, and stays when the name
  changes, so that a link that somebody saved still works.

## Other options, and why not

- **Three columns for each text:** a fourth language would change every table.
- **One table for all texts of the shop:** the database could not check that the thing behind a text exists.
- **One copy of the product for each language:** three stocks and three prices for one shirt.
- **The address follows the name:** each correction of a name breaks links and loses the place in search engines.

## What follows

English is the one text that must always be there. A product is found in a language by its address, so an address is unique
within its language. A name that was badly wrong leaves its trace in the address; if that hurts, a second address that
leads to the first is added, in a new record.
