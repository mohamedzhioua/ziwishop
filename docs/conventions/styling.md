# Styling

- **Shop front:** only the names of the Atelier look, such as `bg-page`, `text-muted`, `text-h1`. They are set once, in
  `apps/storefront/src/app/globals.css`, from [the look](../design/atelier.md). The colours and sizes that Tailwind brings
  are switched off there, so another one cannot be used by accident.
- **Admin:** plain, white on light grey, colour only for states. Its names are in `apps/admin/src/styles.css`.
- A value that is missing is added to that one file, with its reason in the look. It is not written into a page.
- **Start and end, never left and right:** `ms-4`, `ps-gutter`, `text-start`, `start-0`. Arabic turns the page around, and
  only these turn with it. An arrow or another picture that points somewhere turns too. The one exception:
  [words on a photograph](languages.md#direction).
- Design for the phone first, then look at 1440 px.
- Quiet motion, only with `motion-safe:`, so that it stops for people who ask for less motion.
- The look changes only from pictures of real shops, named. An invented look was rejected once.
- Sentence case for titles and buttons, in every language. No capitals for effect.
