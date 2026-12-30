# 005: the licence, and a front page that explains the repository

Asked: the owner, 2026-12-29

Needs: none

Branch: 005-front-page

## The request, word for word

> for the ziwishop we need to add a licence MIT and make the readme file explain it all about the repo and have screenshots and more nut before udo it we must make sure to do the needed research for it to check what most stared repos does and also as it's a open source we must show how working must be (my goal of the project is to higlight my ai skills

## Done when

- `LICENSE` holds the MIT text, each `package.json` names it, and what others made is listed with its own terms.
- `README.md` says what ZIWI is, what works, how it is built with AI agents, and how to start it, with pictures of the shop
  and the admin. Each claim in it can be checked in this repository.
- `CONTRIBUTING.md` says how work moves here, also with AI. `SECURITY.md` says how to report a hole.
- Somebody who did not write them has compared the claims with the code.

## Where it stands

The research read 16 repositories. The texts and the pictures are there, and a fresh reader compared each claim with the
code. What was found is repaired. The menu of plan 02 is in the text and in the pictures.

On 2026-12-30 the owner said that the name in the licence is right, and left the rest to Fable (owner decision 0009): the
seven scripts from the owner's starter go under MIT too, private security reports are switched on, and there is a form for a
fault and one for a pull request. After the merge come the topics on GitHub. The picture for a shared link is uploaded by the
owner. What is still the
owner's stands in the handoff.

## Proof

Pull request 10, merged on 2026-12-30 with `verify` green. GitHub names the licence as MIT. The page was opened without an
account: every picture shows. Every link to a file is checked by `pnpm run docs:check`.
