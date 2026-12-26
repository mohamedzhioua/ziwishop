# Every error the API can send

An error has one shape (RFC 9457, `application/problem+json`), made in one place: `apps/api/src/problem-details.ts`.

```json
{ "type": "about:blank", "title": "Not Found", "status": 404, "detail": "Cannot GET /api/unknown" }
```

- **`status` and `type` are the code.** The fronts choose their words from these two, in the reader's language. From plan 01
  on they also read the list of fields, below.
- `title` and `detail` are English, for a developer. A front never shows them to a buyer.
- `type` is `about:blank` while the status says everything. An error with a meaning of its own gets its own `type`, such as
  `/problems/out-of-stock`, and a row in the second table, in the same commit.
- The message of an error of the server (500 and above) stays inside: `detail` is then always the same sentence, and the
  log has the rest.

## By status, today

| Status | When the API sends it                                  | Tested |
| ------ | ------------------------------------------------------ | ------ |
| 400    | The address or the request itself cannot be read       | yes    |
| 404    | No route has this address                              | yes    |
| 408    | The request did not arrive in time                     | no     |
| 413    | The request carries more than 1 MB                     | no     |
| 431    | The head of the request is too large                   | no     |
| 500    | Something failed inside                                | yes    |
| 503    | `/api/health/ready` only: the database does not answer | yes    |

## With a type of their own

None yet. The first ones come with the first module, in plan 01.

## Which field is wrong: from plan 01

Today an error does not say which value was wrong. From plan 01 on it carries a list of fields
([decision 0024](../adr/0024-rules-of-the-contract.md)). An example; plan 01 fixes the names:

```json
{
  "type": "/problems/wrong-value",
  "title": "Bad Request",
  "status": 400,
  "detail": "price must be a whole number of the smallest coin",
  "fields": [{ "field": "/price", "code": "not-a-whole-number" }]
}
```

- Each entry has the field and a **code**. The field is the path to the wrong value in the body, written as a JSON Pointer:
  `/variants/3/price` is the price of the fourth variant, because counting starts at 0. For a parameter it is its name. The
  list names every wrong value, not only the first.
- The code says why, in one or two English words that never change. A front turns it into a sentence in the reader's language,
  beside the field.
- Each code gets a row here, in the same commit.
