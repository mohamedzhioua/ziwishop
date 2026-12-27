# 003: Keyboard, screen reader and words in the forms of the admin

Asked: found by the agent, 2026-12-27, when two fresh readers went through slices 1 to 5 of plan 02

Needs: none

Branch:

## The request, word for word

Nobody asked. One of the readers looked at the keyboard and the words of the admin. These five can wait. They were seen in
the code, and 1 to 3 were tried in a test, but nobody has used a screen reader. Each stands here with its smallest repair:

1. **"Try again" on a page with a form** (`apps/admin/src/app/FormPage.tsx`). When it works, the button goes away, the
   keyboard falls back to the top of the page, and nothing says that the form is there. When it fails again, the line says
   so. Repair: when the answers arrive after it, put the keyboard on the title, as `openAgain` does there.
2. **The first save of a new product** (`apps/admin/src/app/ProductPage.tsx`). Its own page opens and its title is read, but
   "Saved." is neither shown nor said there. Repair: the bar of the opened page begins with "Saved.", for example through a
   flag in the state of the navigation.
3. **A link inside a page,** such as the one to a product (`apps/admin/src/app/Shell.tsx`,
   `apps/admin/src/app/LanguageProvider.tsx`). It is gone with its page, so the keyboard falls back to the top. A screen
   reader hears nothing of the new page, also after a link of the menu, and every page has the title "ZIWI admin". Repair:
   after each change of page, put the keyboard on its `h1`.
4. **The names of the text fields** (`apps/admin/src/app/TextField.tsx`). They are only "English", "العربية" and "Français".
   In its list of all fields a screen reader cannot tell the name of the product from the name of a colour. Repair: name
   each field by its group and its language, such as "Colour 2 English", with the two ids in `aria-labelledby`.
5. **A text that is too long** (`FieldCode.too-long` in `apps/admin/src/messages/`). The sentence does not say how much is
   allowed: 20 characters for a size, 40 for a code, 200 for a name, 5,000 for a description. Repair: each field gives its
   own `max` to the sentence.
   - English: `At most {max} characters.`
   - French: `{max} caractères au plus.`
   - Arabic: `{max, plural, few {# أحرف على الأكثر} many {# حرفًا على الأكثر} other {# حرف على الأكثر}}`

## Done when

- A test shows each of the five: where the keyboard is, what the line says, what a field is called, and how much is allowed.
- Somebody has gone through the page of a product and the list of sizes with a screen reader.

## Where it stands

Nothing is begun.

## Proof

_The command that shows it works, and the line it printed._
