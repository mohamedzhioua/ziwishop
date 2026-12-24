# Environment variables of the API

The API reads its environment once, at the start, through one schema: `apps/api/src/config.ts`. A bad value stops
the start, and the message names the variable.

| Variable       | Default      | Accepted values                                    | What it does                                                                                                                                                               |
| -------------- | ------------ | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`     | `production` | `development`, `test`, `production`                | Names the kind of run. The API checks it; none of its own code acts on it yet.                                                                                             |
| `HOST`         | `127.0.0.1`  | An address or a host name, not empty               | The address the API listens on. The default answers only this machine; a container usually needs `0.0.0.0`.                                                                |
| `PORT`         | `3001`       | A whole number from 1 to 65535                     | The port the API listens on.                                                                                                                                               |
| `CORS_ORIGINS` | empty        | Exact origins, with a comma between them, or empty | The web pages whose browser code may call the API, such as `https://shop.example,https://admin.shop.example`. `*`, a path and a slash at the end are refused. Empty: none. |

`apps/api/.env.example` lists the same variables. `pnpm --filter @ziwishop/api run dev` also reads `apps/api/.env`
when that file exists. `start` does not: there, the variables come from the machine that runs the API.
