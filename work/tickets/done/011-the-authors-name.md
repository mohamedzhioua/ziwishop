# 011: the author's name and portfolio, wherever somebody takes the code from

Asked: the owner, 2026-12-30

Needs: none

Branch: 010-logo

## The request, word for word

> make sure everywhere in the repo mohamed zhioua name and link to portfolio is existing so anyone take the repo we guarante my name is in there

## Done when

- The name and the link stand in the licence, in the README, in each `package.json`, in the README of each app
  and package, and in the file from which GitHub makes "Cite this repository".
- Every page of the shop names the author in its head, and each page of a country at its foot too, in the three languages.
  The admin names the author in its head.
- The README says what the licence asks of whoever copies the code.

## Where it stands

Built, in one change with the logo. The MIT licence makes everybody keep the line with the name in each copy. It does not make
them keep the README or the foot of the shop, and no file can stop somebody from breaking a licence.

Left out: the name in every single source file. It would stand in some hundred files and be one more thing to keep right.

## Proof

`node --test test/shell.test.mjs` in `apps/storefront` on 2026-12-30: "every kind of page names the author, and a page of a
country leads to the portfolio" and "the admin has the same icon and names the author", `fail 0`. Both were red before.
`git grep -l "mohamedzhioua.com"` lists the licence, every package and every page named above.
