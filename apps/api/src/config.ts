import { accessSync, constants, existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { z } from 'zod'

function isWebOrigin(value: string): boolean {
  return /^https?:\/\//.test(value) && !value.includes('*') && URL.canParse(value) && new URL(value).origin === value
}

/** A whole address: without a host or a name of a database, the driver would guess them from the machine. */
function isDatabaseAddress(value: string): boolean {
  if (!value.startsWith('postgresql://') || !URL.canParse(value)) return false
  const { hostname, pathname } = new URL(value)
  return hostname !== '' && pathname.length > 1
}

/** One mail server. What stands behind a `?` would change how it is spoken to, also whether its certificate is looked at. */
function isMailServer(value: string): boolean {
  if (value === '') return true
  if (!/^smtps?:\/\//.test(value) || !URL.canParse(value)) return false
  const { hostname, pathname, search, hash } = new URL(value)
  return hostname !== '' && ['', '/'].includes(pathname) && search === '' && hash === ''
}

/** `ZIWI <orders@shop.example>`, or the address alone. */
const SENDER = /^(?:([^<>"\p{Cc}]*)<([^\s@,;<>]+@[^\s@,;<>]+)>|([^\s@,;<>]+@[^\s@,;<>]+))$/u

/** The path is the same from `src/` and from `dist/`, wherever the API was started. */
const seenFromTheApp = (folder: string) => path.resolve(import.meta.dirname, '..', folder)

/** A folder that the API can write into, or a place where it can make one. This only looks and makes nothing. */
function canHoldFiles(folder: string): boolean {
  const above = path.dirname(folder)
  if (!existsSync(folder)) return above !== folder && canHoldFiles(above)
  try {
    accessSync(folder, constants.W_OK)
    return statSync(folder).isDirectory()
  } catch {
    return false
  }
}

const noFolder = { error: 'must be a folder that the API can write into, or a place where it can make one' }

/** Every environment variable the API reads. Nothing else reads `process.env`. */
export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('production'),
  HOST: z.string().min(1).default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((list) =>
      list
        .split(',')
        .map((origin) => origin.trim())
        .filter((origin) => origin !== ''),
    )
    .pipe(
      z.array(
        z.string().refine(isWebOrigin, {
          error: 'each entry must be an exact origin such as https://shop.example (no *, no path, no slash at the end)',
        }),
      ),
    ),
  // The database of `compose.yaml`, which only this machine reaches, and the user that `database:migrate` makes for the API there.
  // It never names the owner of the tables: the API would not start (docs/adr/0037).
  DATABASE_URL: z.string().default('postgresql://ziwi_app:ziwi_app@127.0.0.1:5435/ziwi').refine(isDatabaseAddress, {
    error: 'must be a whole address, with the host and the name of the database, that begins with postgresql://',
  }),
  // The address of the shop as a buyer types it. The cookie of a bag goes by it: Secure for https alone.
  SHOP_URL: z.string().default('http://localhost:3000').refine(isWebOrigin, {
    error: 'must be an address such as https://shop.example (no path, no slash at the end)',
  }),
  // The files of the pictures (docs/adr/0028). The first picture makes the folder.
  PICTURES_DIR: z
    .string()
    .min(1, noFolder)
    .default('pictures')
    .transform(seenFromTheApp)
    .refine(canHoldFiles, noFolder),
  // The mail server (docs/adr/0036). It can hold a password. Empty: no e-mail is ever sent, and each order says so.
  MAIL_URL: z.string().default('').refine(isMailServer, {
    error:
      'must be empty, or an address such as smtps://name:password@mail.example with nothing behind the host and port',
  }),
  // From whom the e-mails come.
  MAIL_FROM: z
    .string()
    .default('')
    .refine((value) => value === '' || SENDER.test(value), {
      error: 'must be an address such as orders@shop.example or ZIWI <orders@shop.example>',
    })
    .transform((value) => {
      const [, name = '', named, alone] = SENDER.exec(value) ?? []
      const address = named ?? alone
      return address === undefined ? null : { name: name.trim(), address }
    }),
})

const wholeSchema = envSchema.refine(({ MAIL_URL, MAIL_FROM }) => MAIL_URL === '' || MAIL_FROM !== null, {
  path: ['MAIL_FROM'],
  error: 'must be there when MAIL_URL is: it says from whom the e-mails come',
})

export type Config = z.infer<typeof envSchema>
/** Under this name a module gets the settings of the running API. */
export const CONFIG = Symbol('CONFIG')

export function loadConfig(env: Record<string, string | undefined>): Config {
  const result = wholeSchema.safeParse(env)
  if (result.success) return result.data

  const problems = result.error.issues.map((issue) => `  ${String(issue.path[0])}: ${issue.message}`)
  throw new Error(`Bad environment:\n${problems.join('\n')}`)
}
