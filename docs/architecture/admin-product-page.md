# The page of a product in the admin

Staff do most of their work on this page of the admin, the pages where they run the shop ZIWI. It has the form of every page
of one thing: [how the admin is built](admin-design.md), part 5, says it. This page adds what only a product has.

A new product has its name and its description in three languages. Once it is saved, the page also has its categories, its
collections, and its colours in their order, each with its pictures, its model, and its sizes with a code and a price in each
currency. Then its size guide, fit, fabric, care and origin, whether it is in the shop, and for each size how many pieces
there are and its low level.

## 1. More than one form

- **An action where something is typed is a form of its own** under the first one, with its own bar and its own answer:
  `ProductStock.tsx`. It leaves alone what is typed in the first form, and "Discard changes" of the one keeps what stands in
  the other. What a page sends goes out one after the other. A link at the top leads to it, because on a phone the first
  form is long.
- **On the page of a product** the categories that it is in stand above the tree. In the tree each person is a fold, so 40
  categories do not fill a phone. The collections stand under it as one plain list. One that is not there any more stands
  apart with its reason until it is unticked.

## 2. Stock and low levels

- **A change of stock** begins with what happened: received, damaged or counted. Then each size of each colour has a field,
  also one that is no longer sold. It says so, and its pieces are still there. One save writes all the numbers that were
  typed. So a delivery in five sizes is one reason and five numbers. No piece received or damaged is nothing that happened,
  so a 0 there is left out: a delivery note has one for a size that did not come. A count of 0 is sent. A count is compared
  with the number that stood there when it was typed. When that one has changed, its field says the new number, the others
  stay, and a second save counts against it. Under the pieces of a size stands how many of them are promised, when some are:
  fewer than those cannot be counted, and the field then leads to the orders that hold them.
- **The low levels** are a form of their own under the stock, `LowLevels.tsx`: a level is a setting, and no piece moves. Each
  field shows the level of now, and only those that were changed are sent. When somebody else set one meanwhile, the bar
  says so as for a product.
- **Where the pieces are typed** is said beside a new size, because this part comes only after the save. While no size has
  a free piece, a line beside "Show in the shop" says that all is sold out, and leads here.
- **A line of the list of low stock** leads to the stock on the page of its product. The keyboard begins there.
- **What happened to one size** opens in a window over the page, ten lines at a time: when, what, the change, the pieces after.

## 3. Prices

- **A price in each currency** has a column of its own, with the currency in its head. Where there is no room, as on a phone,
  a size takes two lines: its code, then its prices, each under its currency. A size that somebody ticks begins with the
  prices of the nearest one ([the rule](../../apps/admin/README.md)). They are seen before anything is saved, and whoever
  leaves then is asked, as after every change.
- **A price is a text until it is read:** digits, then a comma or a point and at most the decimals of the currency. So
  `59.500` is 59 dinars and 500 millimes, and in euros it is no price. The digits from ٠ to ٩ and the sign ٫ of an Arabic
  keyboard count as well. Nothing is rounded. A text that is no price stays in its field and goes out as "no price", so the
  API names it with every other value that is not well formed. The smallest price is one coin: the API refuses 0, and the
  field says so. A code that is taken comes in the answer after that.
- **A price that can be meant in two ways** is said in words while somebody types: under `1,250` in dinars stands how it was
  read, 1 dinar 250 millimes, and what to type for 1250. That is a hint. It refuses nothing, and a price that comes from the
  store has none.

## 4. Pictures

- **The pictures of a colour** (`ColourPictures.tsx`) stand two beside each other on a phone, in the order of the shop. A colour
  that is not saved yet says that it has to be. What is chosen in the field, or dropped onto it, goes out at once.
  - **One file after the other,** because the API makes one picture at a time. A line says "Sending picture 2 of 5…", and a
    screen reader reads it. A file that is refused is named with its reason, and the others stay.
    When too many wait for the API already, or the product is being saved elsewhere, the reason says to send it again:
    nothing was made of it.
  - **When no answer comes,** nothing is sent again by itself. The page asks what is there by now, and says to look first.
  - **Their order and their texts** go with the one save of the product. A text is no duty: the field says what the shop says
    without one. A picture that comes or goes while somebody types joins what was typed. When a save is refused because
    somebody else added one, it stands there too, and the next save is kept.
  - **To take one away** asks first, with the picture beside the question, and is done at once. When the shop then no longer
    shows the colour, the question says so.
  - **Whoever leaves while they are on their way is asked.** The one on its way still arrives, the others are not sent.
  - Makers whose admins we follow, read on 2026-12-28:
    [WooCommerce](https://woocommerce.com/document/adding-product-images-and-galleries/) keeps the order with "Update",
    [PrestaShop](https://docs.prestashop-project.org/v.8-documentation/user-guide/selling/managing-catalog/managing-products)
    takes several files with a text for each, [Medusa](https://docs.medusajs.com/user-guide/products/edit) asks first.
