# The logo

The owner asked for it on 2026-12-30. Claude wrote the brief, and Codex drew it from that as vectors. The owner liked the W
and asked for better letters beside it, so the Z and the two I come from a second round with four versions. This is the one
called "the cut".

The W is a coat being closed: one side lies over the other, and a thin line of light shows between them. The Z leans at the
same angle. The two I are as light as the thin arms of the W stood upright, and their ends are cut along its thick stroke. The wordmark is used wherever four letters fit. The W alone stands where they do not. It is not a Z, so that it is not taken for
another company of that name.

## Where each file is used

| File                                  | Used for                                                                                                      |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `wordmark.svg`, `wordmark-light.svg`  | The name in ink, and in the colour of the page. The shop draws the first, in the colour of the text around it |
| `banner.svg`                          | The name on the green, on top of the README. It reads on a light and on a dark page                           |
| `symbol.svg`                          | The W alone. No page uses it yet                                                                              |
| `app-icon.svg`                        | The W with more room around it: `apple-icon.png`, `icon-192.png`, `icon-512.png`                              |
| `app-icon-maskable.svg`               | For Android, which cuts its own shape: `maskable-192.png`, `maskable-512.png`                                 |
| `apps/storefront/src/app/icon.svg`    | The tab of a browser. The admin has a copy in `apps/admin/public/`                                            |
| `apps/storefront/src/app/icon1.png`   | 96 pixels, for search engines                                                                                 |
| `apps/storefront/src/app/favicon.ico` | 16, 32 and 48 pixels, for what asks for it unasked. The admin has a copy                                      |

The points of the wordmark stand in `apps/storefront/src/components/logo.tsx`, in both wordmarks and in the banner. A test
compares the first two. The PNG and ICO files were made from the vectors by `sharp`: a changed W needs them made again, and
no check notices it.

## How to use it

- In ink on the page, or in the colour of the page on a photograph or on the green. No other colour, no shadow.
- It is never turned around for Arabic, never slanted, never stretched.
- About 20 pixels high in the shop. Below 16 pixels the W stands alone.

## What was not checked

No trademark register was searched. That belongs to the check of the name (Q6), before the shop opens. The icons were looked
at as pictures, not on a real phone.
