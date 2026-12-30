# 007: Somebody new finds their way in the admin without asking

Asked: nobody, found on 2026-12-30 by looking at each step of slice 25 of plan 02, and by an agent that used the admin
without having read its code

Needs: nothing

Branch:

## The request, word for word

Nobody asked. The browser test goes the whole way, from an empty product to the shop. An agent that had not read the code
went it too, in 19 minutes, and came to the end. What really stopped it is repaired: 0 pieces received, where the pieces are
typed, and what comes before the first product. These places are left, where it stopped for a moment or had to guess:

1. **Stock** shows no field until "What happened?" is answered, and nothing says so.
2. **"The shop cannot show this colour: no size with a price"** stays until the save, although both are typed.
3. **On a phone** the page of a product is about ten screens long, and "Show in the shop" is far down.
4. **"It cannot be shown yet"** says what is missing and does not lead there.
5. **From the product** no link leads to its page in the shop.
6. **"Show in the shop"** gives no warning when the care text is missing in a language. The shop then shows it in English.
7. **Categories** are found under "Content", which has to be guessed.
8. **"Cannot be deleted"** is said of a category and a size guide only after the save.
9. **The name of a size guide** is read by customers, and its field does not say so.
10. **"The addresses never change afterwards"** frightens, because it does not say which addresses.
11. **The size guide in French** has two columns "Taille", when staff name the waist so.
12. **"No longer sold"** was nearly ticked for a size that had not come yet.
13. **The model's height and size** are typed again for each colour.
14. **The arrows of the pictures** point up and down, while the pictures lie side by side.
15. **The list of fibres** begins with abaca. Cotton and linen are far down.
16. **"189.000" dinars** looks like 189 thousand for a moment.
17. **"Text" under a picture** does not say what it is for.
18. **The first page** says only that the API runs, and pages that are not built yet name a "step 6".
19. **"Falls loosely"**, as a delivery note says it, is no choice in "Fit".
20. **The foot of the shop** says that photographs and texts are examples, also when they are real.

"Femme c4525560" stood in the shop's menu for a moment. That name came from a page that our own tests had left in the same
folder, not from the shop.

## Done when

- The owner has said which of these are done. Each of those has a test in the admin, in three languages.

## Where it stands

Nothing is begun.

## Proof

_The command that shows it works, and the line it printed._
