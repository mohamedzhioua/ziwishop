# The screens

Every screen that exists, with the picture it was looked at. A screen is done when somebody has opened it in a browser, in
all three languages, on a phone (390 px) and at 1440 px. A screen that changes gets a new picture in the same commit.

| Screen                                                                                   | Its addresses                                                              | Looked at  | Picture                                                                |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------- |
| Shop front: the question for the country, also as "not found"                            | `/ziwi`, and any address of a shop without a country, such as `/ziwi/none` | 2026-12-28 | [shop-start.jpg](screens/shop-start.jpg)                               |
| Shop front: home (sample content)                                                        | `/ziwi/tn/ar`, `/ziwi/fr/fr`, `/ziwi/gb/en`, and six more like them        | 2026-12-30 | [shop-home.jpg](screens/shop-home.jpg)                                 |
| Shop front: the menu, opened                                                             | every page of a country, a click on a name such as "Women"                 | 2026-12-29 | [shop-menu.jpg](screens/shop-menu.jpg)                                 |
| Shop front: an address without a page, and a product that is gone                        | any other in a country, such as `/ziwi/fr/fr/none`                         | 2026-12-31 | [shop-not-found.jpg](screens/shop-not-found.jpg)                       |
| Shop front: a product, here with one size sold out and few left of another               | `/ziwi/gb/en/products/<address of a colour>`, and eight like it            | 2026-12-31 | [shop-product.jpg](screens/shop-product.jpg)                           |
| Shop front: a product, right after a press on "Add to bag"                               | the same                                                                   | 2026-12-31 | [shop-add-to-bag.jpg](screens/shop-add-to-bag.jpg)                     |
| Shop front: the size guide of a product, opened                                          | `/ziwi/gb/en/products/<address of a colour>`, and eight like it            | 2026-12-31 | [shop-size-guide.jpg](screens/shop-size-guide.jpg)                     |
| Shop front: the bag, here with a piece of each kind that cannot be bought                | `/ziwi/tn/ar/bag`, and eight like it                                       | 2026-12-31 | [shop-bag.jpg](screens/shop-bag.jpg)                                   |
| Shop front: the bag when it is empty                                                     | the same                                                                   | 2026-12-31 | [shop-bag-empty.jpg](screens/shop-bag-empty.jpg)                       |
| Shop front: the checkout, here with everything typed                                     | `/ziwi/tn/ar/checkout`, and two like it                                    | 2026-12-31 | [shop-checkout.jpg](screens/shop-checkout.jpg)                         |
| Shop front: the checkout with fields that are refused                                    | the same                                                                   | 2026-12-31 | [shop-checkout-refused.jpg](screens/shop-checkout-refused.jpg)         |
| Shop front: after the purchase                                                           | the same                                                                   | 2026-12-31 | [shop-ordered.jpg](screens/shop-ordered.jpg)                           |
| Shop front: the page that follows an order                                               | `/ziwi/tn/ar/order`, and eight like it                                     | 2026-12-31 | [shop-order.jpg](screens/shop-order.jpg)                               |
| Shop front: the same page, after a pair that does not match                              | the same                                                                   | 2026-12-31 | [shop-order-wrong-pair.jpg](screens/shop-order-wrong-pair.jpg)         |
| Shop front: an order that is followed                                                    | the same                                                                   | 2026-12-31 | [shop-order-shown.jpg](screens/shop-order-shown.jpg)                   |
| Shop front: an order that was cancelled                                                  | the same                                                                   | 2026-12-31 | [shop-order-cancelled.jpg](screens/shop-order-cancelled.jpg)           |
| Shop front: further down on a product: delivery, returns and every fact                  | the same                                                                   | 2026-12-31 | [shop-product-facts.jpg](screens/shop-product-facts.jpg)               |
| Shop front: a category, here right after a tap on a size                                 | `/ziwi/gb/en/categories/<address>`, `/2` behind it, and more               | 2026-12-31 | [shop-category.jpg](screens/shop-category.jpg)                         |
| Shop front: a collection, here with sample photographs                                   | `/ziwi/gb/en/collections/<address>`, `/2` behind it, and more              | 2026-12-31 | [shop-collection.jpg](screens/shop-collection.jpg)                     |
| Shop front: what is new, here with some sold out                                         | `/ziwi/gb/en/new`, `/2` behind it, and eight like it                       | 2026-12-31 | [shop-new.jpg](screens/shop-new.jpg)                                   |
| Shop front: a page while the API is down                                                 | any page of a product that was not kept                                    | 2026-12-31 | [shop-unavailable.jpg](screens/shop-unavailable.jpg)                   |
| The e-mail of an order, wide and on a phone, here before the owner gave the shop's facts | sent to the buyer                                                          | 2026-12-31 | [email-order.jpg](screens/email-order.jpg)                             |
| Admin: the list of all shops                                                             | `/`                                                                        | 2027-01-02 | [admin-shops.jpg](screens/admin-shops.jpg)                             |
| Admin: the frame, which names the shop on top of the menu                                | `/ziwi`                                                                    | 2027-01-02 | [admin-frame.jpg](screens/admin-frame.jpg)                             |
| Admin: the frame and Home, with work to do                                               | `/ziwi`                                                                    | 2026-12-31 | [admin-home.jpg](screens/admin-home.jpg)                               |
| Admin: the list of products, here with all downloaded as a file                          | `/products`                                                                | 2026-12-30 | [admin-products.jpg](screens/admin-products.jpg)                       |
| Admin: a product with a size no longer sold and a price missing                          | `/products/<id of a product>`                                              | 2026-12-28 | [admin-product.jpg](screens/admin-product.jpg)                         |
| Admin: the same page further up, with the categories of the product                      | `/products/<id of a product>`                                              | 2026-12-28 | [admin-product-categories.jpg](screens/admin-product-categories.jpg)   |
| Admin: the collections of the product, below its categories                              | `/products/<id of a product>`                                              | 2026-12-29 | [admin-product-collections.jpg](screens/admin-product-collections.jpg) |
| Admin: the pictures of a colour, here with a file that is refused                        | `/products/<id of a product>`                                              | 2026-12-28 | [admin-product-pictures.jpg](screens/admin-product-pictures.jpg)       |
| Admin: the question before a picture goes, here the last one of its colour               | "×" under a picture of that page                                           | 2026-12-28 | [admin-picture-question.jpg](screens/admin-picture-question.jpg)       |
| Admin: the same page further down, with the size guide of a product                      | `/products/<id of a product>`                                              | 2026-12-28 | [admin-product-size-guide.jpg](screens/admin-product-size-guide.jpg)   |
| Admin: further down on a product, its fit, fabric, care and origin                       | `/products/<id of a product>`                                              | 2026-12-28 | [admin-product-facts.jpg](screens/admin-product-facts.jpg)             |
| Admin: the stock of a product, here a count below the promised pieces                    | `/products/<id of a product>#stock`                                        | 2026-12-31 | [admin-stock.jpg](screens/admin-stock.jpg)                             |
| Admin: what happened to the pieces of one size                                           | "History" beside a size of that page                                       | 2026-12-28 | [admin-stock-history.jpg](screens/admin-stock-history.jpg)             |
| Admin: the low level of each size, further down the same page                            | `/products/<id of a product>#low-levels`                                   | 2026-12-30 | [admin-low-levels.jpg](screens/admin-low-levels.jpg)                   |
| Admin: products from a file, here with four faults, and one that can be saved            | `/products/import`                                                         | 2026-12-31 | [admin-products-import.jpg](screens/admin-products-import.jpg)         |
| Admin: a new product                                                                     | `/products/new`                                                            | 2026-12-27 | [admin-product-new.jpg](screens/admin-product-new.jpg)                 |
| Admin: the list of low stock                                                             | `/products/low-stock`                                                      | 2026-12-30 | [admin-low-stock.jpg](screens/admin-low-stock.jpg)                     |
| Admin: the list of sizes, here with a French name that is refused                        | `/products/sizes`                                                          | 2026-12-28 | [admin-sizes.jpg](screens/admin-sizes.jpg)                             |
| Admin: the bar on top, here with a French text that is refused                           | `/content/bar`                                                             | 2026-12-30 | [admin-bar.jpg](screens/admin-bar.jpg)                                 |
| Admin: the tree of the categories, here sorted and not saved yet                         | `/content/categories`                                                      | 2026-12-28 | [admin-categories.jpg](screens/admin-categories.jpg)                   |
| Admin: a category, here with a place that is refused                                     | `/content/categories/<id of a category>`                                   | 2026-12-28 | [admin-category.jpg](screens/admin-category.jpg)                       |
| Admin: a new category                                                                    | `/content/categories/new`                                                  | 2026-12-28 | [admin-category-new.jpg](screens/admin-category-new.jpg)               |
| Admin: the collections, here one without its Arabic name                                 | `/content/collections`                                                     | 2026-12-29 | [admin-collections.jpg](screens/admin-collections.jpg)                 |
| Admin: a collection, with its address in the shop                                        | `/content/collections/<id of a collection>`                                | 2026-12-29 | [admin-collection.jpg](screens/admin-collection.jpg)                   |
| Admin: a new collection                                                                  | `/content/collections/new`                                                 | 2026-12-29 | [admin-collection-new.jpg](screens/admin-collection-new.jpg)           |
| Admin: the size guides, here one without its French name                                 | `/content/size-guides`                                                     | 2026-12-28 | [admin-size-guides.jpg](screens/admin-size-guides.jpg)                 |
| Admin: a size guide, here with a number that is refused                                  | `/content/size-guides/<id of a size guide>`                                | 2026-12-28 | [admin-size-guide.jpg](screens/admin-size-guide.jpg)                   |
| Admin: a new size guide                                                                  | `/content/size-guides/new`                                                 | 2026-12-28 | [admin-size-guide-new.jpg](screens/admin-size-guide-new.jpg)           |
| Admin: the settings of each country, here never free in one                              | `/settings`                                                                | 2026-12-30 | [admin-settings.jpg](screens/admin-settings.jpg)                       |
| Admin: the orders, here one that was refused because it was confirmed before             | `/orders`                                                                  | 2026-12-31 | [admin-orders.jpg](screens/admin-orders.jpg)                           |
| Admin: the question before orders are cancelled                                          | "Cancel" on that page                                                      | 2026-12-31 | [admin-orders-cancel.jpg](screens/admin-orders-cancel.jpg)             |
| Admin: an order that waits for its call                                                  | `/orders/<id of an order>`                                                 | 2026-12-31 | [admin-order.jpg](screens/admin-order.jpg)                             |
| Admin: a cancelled order, with everything that happened to it                            | the same                                                                   | 2026-12-31 | [admin-order-cancelled.jpg](screens/admin-order-cancelled.jpg)         |
| Admin: further down on an order, the e-mail of a note before it is sent                  | the same, "Look at the e-mail"                                             | 2026-12-31 | [admin-order-note.jpg](screens/admin-order-note.jpg)                   |
| Admin: the customers                                                                     | `/customers`                                                               | 2026-12-31 | [admin-customers.jpg](screens/admin-customers.jpg)                     |
| Admin: one customer, with orders in two countries                                        | `/customers/<id of an order>`                                              | 2026-12-31 | [admin-customer.jpg](screens/admin-customer.jpg)                       |
| Admin: the question before typed work is lost                                            | any form, when something is not saved                                      | 2026-12-27 | [admin-leave.jpg](screens/admin-leave.jpg)                             |

The button under the sizes and the page of the bag follow **Les Deux**, seen on 2026-12-30, and the checkout the one of the same
shop, seen on 2026-12-31: [the look](README.md) says what
is taken from there and what is not.

Since 2027-01-02 every address of a page of the admin begins with the shop, such as `/ziwi/orders`, and the frame names the
shop. The pictures from before show the page without that.

The list of orders follows two admins, seen on 2026-12-31. From **Shopify**, in the example of an order list that its
design system publishes: the columns, a box in front of each order, acts that come when one is chosen, and on a phone an
order on three lines, with the number and the day, the name and the total, and where it stands. From **WooCommerce**, in the
picture of its guide: the tabs as links with their counts in brackets, and one field with a button to search. Ours looks for
the number alone.

The page of one order follows three admins, seen on 2026-12-31. From **Medusa**, in the pictures of its guide: number and
moment on top, what was bought with its costs under it, the customer in a panel at the side, payment and delivery as two
states, and the history with the newest line first and its time where the line ends. From **Shopify**, in the page of a single
thing that its design system publishes: two columns, the way back above the title, and the acts of a part inside that part.
From **WooCommerce**, in its guide: the history also says that an e-mail was sent. Ours puts the next action first, with a
sentence and the only dark button. On a phone the customer comes before what was bought, because staff call from there.

The notes of an order follow two admins, seen on 2026-12-31. From **WooCommerce**, in the picture of its guide: one field,
the choice who a note is for, a button whose words change with it, and the notes below, with a head on those for the
customer. There one press sends the e-mail. From **Shopify**, in its guide: a button that only shows the e-mail, and then
"Send" and "Back". Ours says under each choice what the customer sees, because a wish of a shop that uses WooCommerce tells
that "private" was read as "to this customer alone".

The customers follow two admins, seen on 2026-12-31. From **Medusa**, in the pictures of its guide: one table with one
search, and a page with how to reach somebody and their orders in a table under it. There, too, whoever buys without an
account is a customer. From **WooCommerce**, in the guide of its report of customers: the columns with the last order, how
many there are and what was spent, and a search that takes a part of a name. Ours never shows one sum for two countries.

Home follows two admins, seen on 2026-12-31 in their guides. From **Shopify**: the open tasks with their number come first,
each leads to its page, and four numbers of the last 30 days. From **WooCommerce**, in its overview of numbers: each one
with its name, its value, and the change from the period before. Ours writes that change in words, without the green and the
red that such pages often have.

The other three pages of the admin have the same frame and one sentence that says which step builds them. Content has the
ways to the bar on top, the categories, the collections and the size guides too, and says that of the rest.

## What to look for

- Nothing is cut off, runs over a face or a hand, or makes a phone scroll sideways.
- In Arabic the menu starts on the right, and the bag and the search stand on the left. So do Mango and Etoile La Boutique
  (seen on 2026-12-25).
- Arabic letters are joined, and their marks do not touch the line above.
- The Tab key goes through the page in the order it is read, and its mark is always visible.
- The browser's console shows no error of ours. One is known: while the API is down, the page that says so also reports the
  error it stands for.

## The pictures

One sheet per screen: the three languages side by side, wide on top and phone below. In the shop each stands for a country:
Arabic for Tunisia, French for France, English for the United Kingdom. The checkout is in Tunisia in all three. JPEG, under
100 KB, in `screens/`. They show the shape of a page. They are not compared by a check. Those of the shop show the name in
letters of the typeface where the drawn logo stands now, except the ones of a product, of the bag, of the checkout and of the
three lists.
