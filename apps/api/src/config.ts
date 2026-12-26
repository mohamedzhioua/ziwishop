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
  // The one currency of the shop, until question Q1 names the first country.
  CURRENCY: z
    .string()
    .regex(/^[A-Z]{3}$/, { error: 'must be three capital letters, such as EUR' })
    .default('EUR'),
  // The database of `compose.yaml`, which only this machine reaches.
  DATABASE_URL: z.string().default('postgresql://ziwi:ziwi@127.0.0.1:5435/ziwi').refine(isDatabaseAddress, {
    error: 'must be a whole address, with the host and the name of the database, that begins with postgresql://',
  }),
})

export type Config = z.infer<typeof envSchema>
/** Under this name a module gets the settings of the running API. */
export const CONFIG = Symbol('CONFIG')

export function loadConfig(env: Record<string, string | undefined>): Config {
  const result = envSchema.safeParse(env)
  if (result.success) return result.data

  const problems = result.error.issues.map((issue) => `  ${String(issue.path[0])}: ${issue.message}`)
  throw new Error(`Bad environment:\n${problems.join('\n')}`)
}
