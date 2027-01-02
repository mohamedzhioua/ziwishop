import type { NestFastifyApplication } from '@nestjs/platform-fastify'
import type { Country } from '../../src/countries.js'
import type { Bag, Checkout } from '../../src/modules/bag/answers.js'

/** A checkout as it arrives: its end is a text. */
export type Opened = Omit<Checkout, 'ends'> & { ends: string }

export interface Asked {
  country?: Country
  language?: string
  /** The address of the shop. Without it: ZIWI, as in every test that is about one shop. */
  shop?: string
}

/**
 * The browser of one buyer: it keeps the cookie of the bag, and sends it with every question. `cookie` is empty until a piece
 * is in a bag. Where nothing else is said, it asks for the bag of the country `usual`.
 */
export function browser(app: NestFastifyApplication, cookie = '', usual: Country = 'fr') {
  const own = { cookie }
  const ask = async (method: 'GET' | 'POST' | 'PUT', path: string, asked: Asked = {}, payload?: object) => {
    const { country = usual, language = 'en', shop = 'ziwi' } = asked
    const answer = await app.inject({
      method,
      url: `/api/shop/${shop}/bag${path}?country=${country}&language=${language}`,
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
    /** Opens the checkout. `opened` gives back what it says, and fails when it is refused. */
    checkout: (asked?: Asked) => ask('PUT', '/checkout', asked),
    opened: async (asked?: Asked) => {
      const answer = await ask('PUT', '/checkout', asked)
      if (answer.statusCode !== 200) throw new Error(`the checkout did not open: ${answer.body}`)
      return answer.json<Opened>()
    },
  })
}

/** What is in a bag, as short as it can be said. */
export const inBag = ({ lines }: Bag) => lines.map(({ code, pieces }) => [code, pieces])
