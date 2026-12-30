import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Country } from '../../src/countries.js'
import type { Bag } from '../../src/modules/bag/answers.js'

export interface Asked {
  country?: Country
  language?: string
}

/**
 * The browser of one buyer: it keeps the cookie of the bag, and sends it with every question. `cookie` is empty until a piece
 * is in a bag.
 */
export function browser(app: NestFastifyApplication, cookie = '') {
  const own = { cookie }
  const ask = async (method: 'GET' | 'POST' | 'PUT', path: string, asked: Asked = {}, payload?: object) => {
    const { country = 'fr', language = 'en' } = asked
    const answer = await app.inject({
      method,
      url: `/api/shop/bag${path}?country=${country}&language=${language}`,
      headers: own.cookie ? { cookie: own.cookie } : {},
      payload,
    })
    const [set] = [answer.headers['set-cookie'] ?? []].flat()
    if (set) own.cookie = set.split(';')[0]!
    return answer
  }
  return Object.assign(own, {
    ask,
    /** Asks to put so many more pieces of a variant into the bag. */
    add: (code: string, pieces = 1, asked?: Asked) => ask('POST', '/lines', asked, { code, pieces }),
    /** Asks for exactly so many pieces of a variant. With 0 it is taken out. */
    set: (code: string, pieces: number, asked?: Asked) => ask('PUT', '/lines', asked, { code, pieces }),
    read: async (asked?: Asked) => (await ask('GET', '', asked)).json<Bag>(),
  })
}

/** What is in a bag, as short as it can be said. */
export const inBag = ({ lines }: Bag) => lines.map(({ code, pieces }) => [code, pieces])
