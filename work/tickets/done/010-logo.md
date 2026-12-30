# 010: a real logo, and the icons for browsers, phones and Google

Asked: the owner, 2026-12-30

Needs: none

Branch: 010-logo

## The request, word for word

> make sure to generate the ziwi logo for all mobiles and web and the icon that appear on google using codex astra at meduim effort after opus 5.6 at xhigh effort provide the prompt for it , we need the logo of ziwi to be real logo

Later the same day, after seeing the first drawing:

> i like the logo letter W but the others must be enhanced

## Done when

- The name is a drawing of its own in the shop, the same in the three languages, and a screen reader says "ZIWI".
- Each kind of page names an icon for browsers, for search engines, for an iPhone and for Android, and each file is there in
  the size that is said.
- The admin has the icon too, and neither front answers `/favicon.ico` with a 404 any more.
- [The page of the logo](../../../docs/design/logo/README.md) says what it is, where each file is used and what was not
  checked.

## Where it stands

Drawn, and built into both fronts. The W stays as it was. The Z and the two I were drawn again, in four versions. The owner chose the recommended one,
"the cut": "go with the recomended". Google shows the icon only when the shop is online, and decides that by itself.
Not made: a picture for a shared link of the shop. Nobody asked for it.

## Proof

`node --test test/shell.test.mjs` in `apps/storefront` on 2026-12-30, `fail 0`: "every kind of page names the icons for
browsers, search engines and phones, and each is there", "/favicon.ico, which browsers ask for unasked, holds the three small
sizes" and "the admin has the same icon and names the author". All were red before. Released with `v0.3.0`.
