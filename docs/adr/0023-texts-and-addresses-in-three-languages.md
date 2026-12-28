# 0023. Texts and addresses in three languages

- **State:** Accepted ([owner decision 0007](../client-decisions/0007-what-was-recommended.md)). 0032 changes two lines. The main language is English and does not change with the country. The country and the language stand in front of an address, which is the same in every country. [Owner decision 0008](../client-decisions/0008-three-countries.md) adds: a size has a shared name (M, 42), and may have one in each language that wins over it, field by field, because "One size" cannot be said in Arabic or French otherwise.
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
- **A missing text shows the one in the main language**, and the admin marks what is missing. The main language is the one
  setting of decision 0018: English until question Q1 is answered. A text is one field in one language. It is missing when
  there is no row for that language or the field in it is empty, and each field falls back by itself.
- **One address for each product and colour, the same in all three languages.** The language stands in front of it (0018).
  It is made once, from the names of the product and the colour in the main language, and stays when a name changes, so that
  a link that somebody saved still works.

## Other options, and why not

- **Three columns for each text:** a fourth language would change every table.
- **One table for all texts of the shop:** the database could not check that the thing behind a text exists.
- **One copy of the product for each language:** three stocks and three prices for one shirt.
- **An address of its own in each language:** the language library and our language switch put each language in front of the same address, so the link to the other language would lead to "not found".
- **The address follows the name:** each correction of a name breaks links and loses the place in search engines.

## What follows

The text in the main language must always be there. A product is found by its address, so an address is unique in the shop.
An address in each language can come later, as a second address that leads to this one; the other way round would break
saved links. A name that was badly wrong leaves its trace in the address; if that hurts, a second address that
leads to the first is added, in a new record.
