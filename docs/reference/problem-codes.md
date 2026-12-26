# Every error the API can send

An error has one shape (RFC 9457, `application/problem+json`), made in one place: `apps/api/src/problem-details.ts`.

```json
{ "type": "about:blank", "title": "Not Found", "status": 404, "detail": "Cannot GET /api/unknown" }
```

- **`status` and `type` are the code.** The fronts choose their words from these two, in the reader's language. With
  `/problems/wrong-value` they also read the list of fields, below.
- `title` and `detail` are English, for a developer. A front never shows them to a buyer.
- `type` is `about:blank` while the status says everything. An error with a meaning of its own gets its own `type`, such as
  `/problems/out-of-stock`, and a row in the second table, in the same commit.
- The message of an error of the server (500 and above) stays inside: `detail` is then always the same sentence, and the
  log has the rest.

## By status, today

| Status | When the API sends it                                                               | Tested |
| ------ | ----------------------------------------------------------------------------------- | ------ |
| 400    | The address or the request itself cannot be read                                    | yes    |
| 404    | No route has this address, or no product that is sold does                          | yes    |
| 408    | The request did not arrive in time                                                  | no     |
| 413    | The request carries more than 1 MB                                                  | no     |
| 414    | A part of the address is longer than 100 characters. No product has such an address | yes    |
| 431    | The head of the request is too large                                                | no     |
| 500    | Something failed inside                                                             | yes    |
| 503    | `/api/health/ready` only: the database does not answer                              | yes    |

## With a type of their own

| `type`                  | Status | When the API sends it                                        | Tested |
| ----------------------- | ------ | ------------------------------------------------------------ | ------ |
| `/problems/wrong-value` | 400    | A parameter is missing or wrong. `fields` names each of them | yes    |

## Which value is wrong

`/problems/wrong-value` carries a list of fields ([decision 0024](../adr/0024-rules-of-the-contract.md)):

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
  written as a JSON Pointer: `/variants/3/price` is the price of the fourth variant, because counting starts at 0. No route
  takes a body yet; plan 02 brings the first. The list names every wrong value, not only the first.
- The code says why, in one or two English words that never change. A front turns it into a sentence in the reader's language,
  beside the field.
- The codes are a closed list in the contract, `FieldCode`. A front without words for one of them fails its type check.
- Each code gets a row here, in the same commit.

| Code                 | It means                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------- |
| `missing`            | Nothing was sent                                                                          |
| `unknown`            | The value is not one of those that are allowed, such as a language the shop does not have |
| `not-a-whole-number` | It must be a number without a fraction                                                    |
| `too-small`          | The number is below the smallest one allowed                                              |
| `too-large`          | The number is above the largest one allowed                                               |
| `not-valid`          | Wrong in another way. The API never sends it today                                        |
