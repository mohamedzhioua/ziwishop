# Settings

Every setting that an app reads from its environment. The names are also in the `.env.example` beside each app. The files
with the values are never committed, and no agent opens them.

## API

The API reads its environment once, at the start, through one schema: `apps/api/src/config.ts`. A bad value stops
the start, and the message names the variable.

| Variable       | Default                                      | Accepted values                                                                                                   | What it does                                                                                                                                                                                                                                              |
| -------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`     | `production`                                 | `development`, `test`, `production`                                                                               | Names the kind of run. The API checks it; none of its own code acts on it yet.                                                                                                                                                                            |
| `HOST`         | `127.0.0.1`                                  | An address or a host name, not empty                                                                              | The address the API listens on. The default answers only this machine; a container usually needs `0.0.0.0`.                                                                                                                                               |
| `PORT`         | `3001`                                       | A whole number from 1 to 65535                                                                                    | The port the API listens on.                                                                                                                                                                                                                              |
| `CORS_ORIGINS` | empty                                        | Exact origins, with a comma between them, or empty                                                                | The web pages whose browser code may call the API, such as `https://shop.example,https://admin.shop.example`. `*`, a path and a slash at the end are refused. Empty: none.                                                                                |
| `DATABASE_URL` | `postgresql://ziwi:ziwi@127.0.0.1:5435/ziwi` | A whole address that begins with `postgresql://` and names the host and the database                              | The database. The default is the one of `compose.yaml`, which only this machine reaches. The API connects at its first question, so it starts without one. The server gets an address of its own, with a password that stands nowhere in this repository. |
| `PICTURES_DIR` | `pictures`                                   | A folder that the API can write into, or a place where it can make one: a whole path, or one seen from `apps/api` | Where the pictures of products lie ([decision 0028](../adr/0028-where-pictures-live.md)). The first picture makes the folder. On the server it stands outside the folder of a version, and belongs into the backup.                                       |

`apps/api/.env.example` lists the same variables. `dev` and `database:fill` of the API also read `apps/api/.env` when that file
exists. `start` does not: there, the variables come from the machine that runs the API. `database:migrate` reads no variable: it
takes another address behind `--db`.

## Admin

| Variable       | Default                 | Accepted values                        | What it does                                                                                                                                                                           |
| -------------- | ----------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_URL` | `http://127.0.0.1:3001` | The address of the API, without `/api` | Where the pages ask. It is written into the files when the admin is built, so a change needs a new build. Everyone can read it: never put a secret in a name that starts with `VITE_`. |

## Shop front

| Variable  | Default                 | Accepted values                        | What it does                                                                                                                                                                                                                                                                                |
| --------- | ----------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `API_URL` | `http://127.0.0.1:3001` | The address of the API, without `/api` | Where the shop front asks while it makes a page, and where it passes `/api/shop/` on to. It is read when the server starts, not at the build. Without nginx in front, an answer under `/api/shop/` names it in the header `x-middleware-rewrite`; on the server nginx answers those itself. |
