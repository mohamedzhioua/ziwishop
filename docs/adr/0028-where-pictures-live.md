# 0028. Where pictures live

- **State:** Accepted, with plan 02 (its line `Approved:`)
- **Date:** 2026-12-27
- **Rests on:** need D2; decisions 0019, 0024 and 0025; the docs of NestJS, Next.js and sharp, and trials with all three

## Context

From plan 02 on staff send photographs of products. One has about 4 MB, and a phone needs a file of 40 KB. We have one
server and a backup every night. Next.js can make small sizes by itself, at a public address: that part of it had two
critical holes in autumn 2026, both repaired.

## Decision

- **The API keeps the files in a folder,** named by the setting `PICTURES_DIR`, behind one small interface: write, read,
  take away.
- **It makes four files as soon as a picture comes in:** WebP, 400, 800, 1200 and 1600 pixels wide, without the notes of
  the camera. The package `sharp` does it. The file that was sent is kept, and is never served.
- **No file is written twice.** A changed picture is a new picture, so a browser may keep a file for a year.
- **One picture is the whole body of one request:** JPEG, PNG or WebP, at most 20 MB and 50 million pixels. What `sharp`
  cannot read is refused.
- **A browser gets it at the shop's own address,** `/api/shop/pictures/<id>/<width>.webp`, and staff under
  `/api/admin/pictures/`. Where no nginx stands in front, `src/proxy.ts` of the shop front passes `/api/shop/` on. Next.js
  makes no sizes. Since [0037](0037-many-shops-in-one-database.md) the shop stands in both: `/api/shop/<shop>/pictures/`.

## Other options, and why not

- **A storage service:** a second company, a secret and a bill before the first sale.
- **In the database:** every backup of the orders then carries every photograph.
- **In `public/` of the shop front:** Next.js serves only what was there when it started.
- **Next.js makes the sizes when a page asks:** then a public address works on photographs.
- **A form with several files in one request:** one more package, and one bad file spoils the others.

## What follows

The folder belongs into the backup, and nginx has to let 20 MB through at the address of the admin (plan 07). New sizes
can be made later from the files that were kept. These still hold the notes of the camera, often the place too, and so does
the backup. Whoever has the address of a picture can open it, also when its product
is hidden; nobody can guess one. A second server changes this record.
