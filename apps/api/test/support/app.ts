import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import { loadConfig } from '../../src/config.js'
import { createApp } from '../../src/create-app.js'
import type { NewProduct } from '../../src/fill-in.js'

/** The real API, ready to be asked with `app.inject()`. The caller closes it. */
export async function startApp(settings: Record<string, string>): Promise<NestFastifyApplication> {
  const app = await createApp(loadConfig(settings))
  app.useLogger(false)
  await app.init()
  await app.getHttpAdapter().getInstance().ready()
  return app
}

/** A product with as little as a product can have. A test changes what it is about. */
export function plainProduct(name: string, change: Partial<NewProduct> = {}): NewProduct {
  return {
    texts: { en: { name } },
    colours: [{ texts: { en: { name: 'Navy' } }, variants: [{ size: 'M', code: `${name}-NAVY-M`, amount: 5900 }] }],
    ...change,
  }
}
