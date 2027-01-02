# Every error the API can send

An error has one shape (RFC 9457, `application/problem+json`), made in one place: `apps/api/src/problem-details.ts`.

```json
{ "type": "about:blank", "title": "Not Found", "status": 404, "detail": "Cannot GET /api/unknown" }
```

- **`status` and `type` are the code.** The fronts choose their words from these two, in the reader's language. With
  `/problems/wrong-value` and `/problems/refused` they also read the list of fields, below.
- With `/problems/already-ordered` they read `number`: that of the order which was made of this bag before.
- With `/problems/checkout-over` they read `until`: the moment from which the checkout can be opened again. With
  `/problems/too-many-tries` it is the moment from which the same number can be tried again.
- With `/problems/no-checkout` they read `why`, a closed list: `no-delivery` (staff have not said yet what this country asks
  for a delivery and a return) and `no-way-to-pay`. The bag says the same in `noCheckout`, before anybody asks for the
  checkout.
- **What staff do with orders is no error when it is refused for some of them:** the answer is 200, and its `refused` names
  each with `why`, a closed list in the contract, `WhyNot`. The [module `order`](../../apps/api/src/modules/order/README.md)
  explains them.
- `title` and `detail` are English, for a developer. A front never shows them to a buyer.
- `type` is `about:blank` while the status says everything. An error with a meaning of its own gets its own `type`, such as
  `/problems/out-of-stock`, and a row in the second table, in the same commit.
- The message of an error of the server (500 and above) stays inside: `detail` is then always the same sentence, and the
  log has the rest, with the shop in the route. Of an error of PostgreSQL it has the code, the names of the rule, the table
  and the column, the route and the places in the code. Its message is there only when it repeats no value that somebody
  typed. Of an error of Prisma it has the code, the route and the places, and never the message ([who may do
  what](../architecture/auth-flows.md), part 5).

## By status, today

| Status | When the API sends it                                                                        | Tested |
| ------ | -------------------------------------------------------------------------------------------- | ------ |
| 400    | The address or the request itself cannot be read                                             | yes    |
| 404    | No route has this address, the shop shows nothing at it, or nothing in the admin has this id | yes    |
| 404    | No order has this number and this e-mail address together. Which one is wrong is not said    | yes    |
| 408    | The request did not arrive in time                                                           | no     |
| 413    | The body is too big: a picture or a file with products may have 20 MB, everything else 1 MB  | yes    |
| 414    | A part of the address is longer than 100 characters. No product has such an address          | yes    |
| 415    | This route does not take such a body: a text or a form in place of JSON, an SVG as a picture | yes    |
| 431    | The head of the request is too large                                                         | no     |
| 500    | Something failed inside                                                                      | yes    |
| 503    | No database. Five pictures wait, or two of this shop. A file: another is read, or 65 s over  | yes    |

## With a type of their own

| `type`                      | Status | When the API sends it                                                                                                        | Tested |
| --------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------- | ------ |
| `/problems/no-shop`         | 404    | The address of the request names no shop that is there. It comes before every other check, and names none that is            | yes    |
| `/problems/checkout-over`   | 409    | The 15 minutes of a checkout are over. For two minutes others have their turn: `until` says how long. Nothing was promised   | yes    |
| `/problems/already-ordered` | 409    | This bag was bought before, and now its key came with another contact or address. The first ones hold, nothing was written   | yes    |
| `/problems/no-address`      | 409    | No e-mail can go to the buyer of this order: it is from before addresses were kept, or its address was erased                | yes    |
| `/problems/no-checkout`     | 409    | Nobody can buy in this country yet, whatever is in the bag: `why` says what is missing. Nothing was promised or written      | yes    |
| `/problems/too-many-tries`  | 429    | Five wrong pairs came for this number of an order in 15 minutes, whether one has it or not. `until` says when to try again   | yes    |
| `/problems/being-saved`     | 503    | The same thing is being saved elsewhere, for longer than a save waits. A bag waits for no variant: at once. Nothing was kept | yes    |
| `/problems/wrong-value`     | 400    | A parameter, or a value in the body, is missing or not well formed. `fields` names each of them                              | yes    |
| `/problems/refused`         | 409    | The request is well formed, and a rule says no. `fields` names each value, or the whole thing                                | yes    |

## Which value is wrong

`/problems/wrong-value` and `/problems/refused` carry a list of fields ([decision
0024](../adr/0024-rules-of-the-contract.md), [decision 0029](../adr/0029-refusals-and-two-who-save.md)):

```json
{
  "type": "/problems/wrong-value",
  "title": "Bad Request",
  "status": 400,
  "detail": "language: missing, page: too-small",
  "fields": [
    { "field": "language", "code": "missing" },
    { "field": "page", "code": "too-small" }
  ]
}
```

- Each entry has the field and a **code**. For a parameter the field is its name. For a value in a body it is the path to it,
  written as a JSON Pointer (RFC 6901): `/colours/0/variants/3/code` is the code of the fourth variant of the first colour,
  because counting starts at 0. Inside a name `~` is written `~0` and `/` is written `~1`. An empty field is the body itself.
  In a file with products it is the row, as a spreadsheet counts it, and the column: `/4/price_GBP`. "Show" sends only a
  version, and its fields are those of a save of this product. The list names every wrong value, not only the first.
- The code says why, in one or two English words that never change. A front turns it into a sentence in the reader's language,
  beside the field.
- The codes are a closed list in the contract, `FieldCode`. A front without words for one of them fails its type check.
- Each code gets a row here, in the same commit.

| Code                 | It means                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `missing`            | Nothing was sent, or a save left out names that are there. When staff show a product: it is not there yet, such as a picture. At `/lines` of a checkout: the bag is empty. At `/phone` or `/postcode` of a purchase: this country needs it                                                                                                                                                                                          |
| `unknown`            | It is not one of those that are allowed, such as a country the shop does not have, or a size, category or collection that is not there. For a bag and its checkout: no variant that is sold in this country has this code. At `/key` of a purchase: this browser has no such bag and no such order. At `/wayToPay`: one cannot pay so in this country. At `/delivery/currency` of a country: it is not the currency of that country |
| `not-a-whole-number` | It must be a number without a fraction                                                                                                                                                                                                                                                                                                                                                                                              |
| `too-small`          | The number is below the smallest one allowed, or a picture is less than 800 pixels wide                                                                                                                                                                                                                                                                                                                                             |
| `too-large`          | The number is above the largest one allowed, or a picture has more than 50 million pixels. At the empty field of a bag: it would have more than 30 pieces                                                                                                                                                                                                                                                                           |
| `too-long`           | The text has more letters than fit in this field, or a file with products more cells in a row, or more rows, than fit                                                                                                                                                                                                                                                                                                               |
| `taken`              | Another one has it already, such as the name of a size, also in one language, or the code of a variant. At `/key` of a note: another note was written with it                                                                                                                                                                                                                                                                       |
| `not-100-percent`    | The shares of a fabric, or of its main lining, do not make 100 together                                                                                                                                                                                                                                                                                                                                                             |
| `changed`            | It is not what it was when the form was opened. Open it again. For a count of pieces, or the pictures of a colour: look at those of now, then save again. At `/seen` of a purchase: the bag, a price, the delivery or the rule for a return is not what the buyer saw, so open the checkout again. At `/seen` of a note: the order or its last e-mail changed, so look at it again                                                  |
| `not-a-picture`      | The file cannot be read as one still picture in JPEG, PNG or WebP                                                                                                                                                                                                                                                                                                                                                                   |
| `not-utf-8`          | The file with products is not written in UTF-8                                                                                                                                                                                                                                                                                                                                                                                      |
| `not-enough`         | Fewer free pieces are there than should go, or than a bag, its checkout or its purchase asks for                                                                                                                                                                                                                                                                                                                                    |
| `promised`           | More pieces than this number are promised to buyers, so no count and no file can set it                                                                                                                                                                                                                                                                                                                                             |
| `differs`            | In a file with products: it does not fit the other rows of this product or colour, or what the code stands for                                                                                                                                                                                                                                                                                                                      |
| `not-valid`          | Wrong otherwise: a number for a text, a zero byte, a name of signs only, a space in a code, a category on a fourth level. In a purchase: a line break or another control sign, or an e-mail address without its form                                                                                                                                                                                                                |
