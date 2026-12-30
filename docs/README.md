# Docs

One table, from a question to the one page that answers it. What is asked, planned and done is in
[work](../work/README.md).

| Your question                                                                       | The page                                                                                   |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **The shop**                                                                        |                                                                                            |
| What is ZIWI, for whom, what must it do, and which step builds it?                  | [requirements.md](requirements.md)                                                         |
| What can only the owner answer, and what do we assume until then?                   | [open-questions.md](open-questions.md)                                                     |
| What did the owner decide, in his own words?                                        | [client-decisions/](client-decisions/)                                                     |
| What does this word mean here?                                                      | [GLOSSARY.md](../GLOSSARY.md)                                                              |
| **How it is built**                                                                 |                                                                                            |
| Who uses it, what are its parts, what happens after a click, and where will it run? | [architecture/c4-model.md](architecture/c4-model.md)                                       |
| How is the API built: its modules, the path of a request, the contract?             | [backend-design.md](architecture/backend-design.md)                                        |
| What does the database keep about a product, a price or an order?                   | [data-model.md](architecture/data-model.md)                                                |
| Where does a stock number come from, and what happens when two people change it?    | [order-and-stock.md](architecture/order-and-stock.md)                                      |
| How is the shop front built: its addresses, how long it keeps a page, its errors?   | [storefront-design.md](architecture/storefront-design.md)                                  |
| How is the admin built: its lists, its pages, its states?                           | [admin-design.md](architecture/admin-design.md)                                            |
| How does the page of a product work there: stock, prices, pictures?                 | [admin-product-page.md](architecture/admin-product-page.md)                                |
| Where is the code for this, and who uses it?                                        | [CODEBASE_MAP.md](CODEBASE_MAP.md)                                                         |
| Why was it built this way, and what was not taken?                                  | [adr/](adr/README.md)                                                                      |
| How should it look?                                                                 | [design/README.md](design/README.md)                                                       |
| Which screens exist, and how do they look?                                          | [design/screens.md](design/screens.md)                                                     |
| Where are the pictures of the front page?                                           | [images/](images/)                                                                         |
| **How we write**                                                                    |                                                                                            |
| How is code written here?                                                           | [conventions/code.md](conventions/code.md)                                                 |
| What gets a test, and where?                                                        | [conventions/testing.md](conventions/testing.md)                                           |
| What must stay secret or safe?                                                      | [conventions/security.md](conventions/security.md)                                         |
| How does somebody from outside help, and what is not under our licence?             | [CONTRIBUTING.md](../CONTRIBUTING.md), [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) |
| Which colours, sizes and directions may I use?                                      | [conventions/styling.md](conventions/styling.md)                                           |
| How are texts written in Arabic, French and English?                                | [conventions/languages.md](conventions/languages.md)                                       |
| Can everyone use this screen?                                                       | [conventions/accessibility.md](conventions/accessibility.md)                               |
| **How do I**                                                                        |                                                                                            |
| add a module, a page or a package?                                                  | [how-to/add-a-part.md](how-to/add-a-part.md)                                               |
| add a text in the three languages?                                                  | [how-to/add-a-text.md](how-to/add-a-text.md)                                               |
| change a table of the database?                                                     | [how-to/change-a-table.md](how-to/change-a-table.md)                                       |
| change what the API answers?                                                        | [how-to/change-the-contract.md](how-to/change-the-contract.md)                             |
| make a release, or take one back?                                                   | [how-to/release.md](how-to/release.md)                                                     |
| know that it is time for more structure?                                            | [how-to/grow.md](how-to/grow.md)                                                           |
| write the page of a new part?                                                       | [templates/part-readme.md](templates/part-readme.md)                                       |
| **Look it up**                                                                      |                                                                                            |
| Which version of a package, and where is its guide?                                 | [reference/docs-sources.md](reference/docs-sources.md)                                     |
| Which skills of the makers do the agents have, and from where?                      | [reference/agent-skills.md](reference/agent-skills.md)                                     |
| Which settings does an app read?                                                    | [reference/env.md](reference/env.md)                                                       |
| What does this error of the API mean?                                               | [reference/problem-codes.md](reference/problem-codes.md)                                   |
| What does a column of the file with all products mean?                              | [reference/products-file.md](reference/products-file.md)                                   |
| What runs where, and what must the server still prove?                              | [devops-ci-note.md](devops-ci-note.md)                                                     |
| What did the research find?                                                         | [research/](research/)                                                                     |
| **Still to come**                                                                   |                                                                                            |
| How is a piece promised and sold, and how does an order move on?                    | The second half of the page on orders and stock, before plan 03                            |
| How does a person sign in, and who may do what?                                     | `architecture/auth-flows.md`, before plan 03                                               |

Three pages the owner saw and accepted. Only the owner can open them; what was decided there is written in these docs:
[the concept](https://claude.ai/artifact/XqKgugxCgqwMNiTmq3EHUD) (what the shop is and how it looks),
[the architecture](https://claude.ai/artifact/ACCyYrciGaYgpFghhbcAzj) (how it is built) and
[the structure](https://claude.ai/artifact/4gYDie6SiHXhA5Q1Atwd5s) (what stands where in this repository).

ZIWI is a project of [Mohamed Zhioua](https://www.mohamedzhioua.com).
