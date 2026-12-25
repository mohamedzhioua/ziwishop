# Every error the API can send

An error has one shape (RFC 9457, `application/problem+json`), made in one place: `apps/api/src/problem-details.ts`.

```json
{ "type": "about:blank", "title": "Not Found", "status": 404, "detail": "Cannot GET /api/unknown" }
```

- **`status` and `type` are the code.** The fronts choose their words from these two, in the reader's language.
- `title` and `detail` are English, for a developer. A front never shows them to a buyer.
- `type` is `about:blank` while the status says everything. An error with a meaning of its own gets its own `type`, such as
  `/problems/out-of-stock`, and a row in the second table, in the same commit.
- The message of an error of the server (500 and above) stays inside: `detail` is then always the same sentence, and the
  log has the rest.

## By status, today

| Status | When the API sends it                            | Tested |
| ------ | ------------------------------------------------ | ------ |
| 400    | The address or the request itself cannot be read | yes    |
| 404    | No route has this address                        | yes    |
| 408    | The request did not arrive in time               | no     |
| 413    | The request carries more than 1 MB               | no     |
| 431    | The head of the request is too large             | no     |
| 500    | Something failed inside                          | yes    |

## With a type of their own

None yet. The first ones come with the first module, in plan 01.
