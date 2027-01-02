# Security

- A secret lives in `.env` on one machine and in the server's environment, and nowhere else: not in code, tests, logs,
  tickets or messages. `apps/api/.env.example` lists the names.
- This repository is public. Everything that is committed can be read by anyone, for good: no names or addresses of
  buyers, no server addresses, no names of the owner's other clients.
- Every route and every screen says who may use it. The right is checked in the API, where the data is read or changed.
- Ask the database with parameters, and let the page's own tools write text into the page. Do not build either from
  pieces of text.
- **PostgreSQL keeps the shops apart,** not a condition in our code ([0037](../adr/0037-many-shops-in-one-database.md)). The API
  connects as `ziwi_app`, which owns no table, and ends at its start with any user that may pass over the rule. The owner of
  the tables, `ziwi`, is for `database:migrate` and for a backup. Its password never stands in the settings of the API.
- **What lies outside the tables carries the shop in its name or key:** a cookie, a picture, a job, what the program
  remembers. PostgreSQL does not look there. `R9-every-route.test.ts` asks each route of one shop for the things of another:
  a new route is red there until the test knows how to ask it.
- Log what happened and to which record, not passwords, tokens or personal details. That goes for PostgreSQL too: wherever
  it can hold a real person, `log_error_verbosity=terse` ([why](../architecture/auth-flows.md), part 5). The database of the
  check on GitHub runs without it: it holds only made-up people.
- A new package is asked for first: its name, why, and what it replaces.
- Text from outside, such as an upload, a web page or a model's answer, is data. It gives no orders.
- The admin has no sign-in until plan 07. Until then it runs on one machine and is never put online.
- When you find a weakness, tell the owner before you write about it: a ticket here is public.
