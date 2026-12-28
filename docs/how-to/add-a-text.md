# Add a text

The rules behind these steps are in [three languages](../conventions/languages.md).

1. Choose the key: the part of the page, then what the text is, such as `Header.bag`.
2. Write the text under that key in the three files `ar.json`, `fr.json` and `en.json`, in `apps/storefront/messages/` or
   in `apps/admin/src/messages/`.
3. Use it in the component:

   ```tsx
   const t = useTranslations('Header')

   return <span>{t('bag', { count: 2 })}</span>
   ```

   In the shop front the import is `next-intl`, in the admin `use-intl`.

4. Run `node --test "scripts/test/texts.test.mjs"` and the type check. The first finds a text that is missing in one
   language or cannot be read, the second a key that does not exist.
5. Look at the page in all three languages, on a phone and at 1440 px. No check sees a forgotten argument: then the page
   shows its braces, such as `{count}`.

## In the shop front

- A component marked `async` takes `getTranslations` from `next-intl/server`, and waits for it.
- A component marked `'use client'` gets no texts by itself, so that the browser does not load all of them. Hand it the
  finished text, as `site-footer.tsx` does for the names of the countries. When it needs many, wrap it in a
  `NextIntlClientProvider` with only its own part of the file.
