import { rm } from 'node:fs/promises'
import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { vi } from 'vitest'
import { loadConfig } from '../../src/config.js'
import { createApp } from '../../src/create-app.js'
import type { Currency } from '../../src/currencies.js'
import type { NewProduct } from '../../src/fill-in.js'
import { newPicturesFolder } from './pictures-folder.js'
import { plainPicture } from './plain-picture.js'

// `fillIn` makes a picture for each colour. On a busy computer that takes longer than the 10 seconds that a hook has.
vi.setConfig({ hookTimeout: 60_000 })

/** The real API, ready to be asked with `app.inject()`, with a folder of its own for pictures. The caller closes it. */
export async function startApp(settings: Record<string, string>): Promise<NestFastifyApplication> {
  const PICTURES_DIR = newPicturesFolder()
  const app = await createApp(loadConfig({ ...settings, PICTURES_DIR }))
  app.useLogger(false)
  const removeFolder = () => rm(PICTURES_DIR, { recursive: true, force: true })
  app.getHttpAdapter().getInstance().addHook('onClose', removeFolder)
  await app.init()
  await app.getHttpAdapter().getInstance().ready()
  return app
}

/** A price in each currency, for `fillIn`. No two have the same amount, so a test notices when one stands for another. */
export const inEachCurrency = (euros: number): Record<Currency, number> => ({
  TND: euros * 30,
  EUR: euros,
  GBP: euros + 1,
})

/** The same prices, as a save brings them and as the admin is answered. */
export const priceList = (euros: number) =>
  Object.entries(inEachCurrency(euros)).map(([currency, amount]) => ({ currency, amount }))

/**
 * Gives a colour a picture as staff do, and gives back its id. A colour without one is not in the shop, so a test that adds a
 * colour by itself needs this. `fillIn` brings one for each colour.
 */
export async function addPicture(app: NestFastifyApplication, colourId: string, width?: number, height?: number) {
  const answer = await app.inject({
    method: 'POST',
    url: `/api/admin/ziwi/colours/${colourId}/pictures`,
    headers: { 'content-type': 'image/png' },
    payload: await plainPicture(width, height),
  })
  if (answer.statusCode !== 201) throw new Error(`no picture was added: ${answer.body}`)
  return answer.json<{ id: string }>().id
}

/** A product with as little as a product can have. A test changes what it is about. */
export function plainProduct(name: string, change: Partial<NewProduct> = {}): NewProduct {
  // A code takes plain letters and digits only. A name takes the letters of every alphabet, and spaces.
  const code = `${name.replaceAll(/[^A-Za-z0-9]/g, '')}-NAVY-M`
  return {
    texts: { en: { name } },
    colours: [{ texts: { en: { name: 'Navy' } }, variants: [{ size: 'M', code, prices: inEachCurrency(5900) }] }],
    ...change,
  }
}
