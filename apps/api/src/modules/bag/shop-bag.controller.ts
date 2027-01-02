import { Body, Get, Header, HttpCode, Inject, Post, Put, Query, Req, Res } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { cookieHeader, cookieIn, newCookie } from '../../bag-cookie.js'
import { country, language, text, wholeNumberFrom } from '../../check-values.js'
import { CONFIG, type Config } from '../../config.js'
import { ShopRoutes } from '../../shops/routes.js'
import { Bag, Checkout } from './answers.js'
import { BagService, EmptyBag, type Asked } from './bag.service.js'

const bagQuery = z.object({ country, language })
type BagQuery = z.infer<typeof bagQuery>
/** Longer than any code. */
const code = text(100)
const added = z.object({ code, pieces: wholeNumberFrom(1) })
const setTo = z.object({ code, pieces: wholeNumberFrom(0) })

/** What we use of a question and an answer of Fastify. */
interface Question {
  headers: { cookie?: string }
}
interface Reply {
  header(name: string, value: string): Reply
}

/** A bag belongs to one buyer. So nobody keeps an answer about it, also not a refusal. */
const KeptByNobody = () => Header('Cache-Control', 'no-store')

/**
 * The bag of whoever asks. Only their cookie says which one that is, and no answer names it. The cookie is not in the
 * contract: a browser sends it by itself, and no page can read it.
 */
@ShopRoutes('bag')
export class ShopBagController {
  constructor(
    private readonly bags: BagService,
    @Inject(CONFIG) private readonly config: Config,
  ) {}

  @Get()
  @KeptByNobody()
  @ApiOkResponse({
    type: Bag,
    description: 'The bag of this browser in this country, with the prices of now. Empty when it has none.',
  })
  async one(@Query({ schema: bagQuery }) asked: BagQuery, @Req() question: Question): Promise<Bag> {
    const cookie = this.cookieOf(question)
    return cookie === null ? this.bags.empty(asked.country) : await this.bags.read({ ...asked, cookie }, new Date())
  }

  @Post('lines')
  @HttpCode(200)
  @KeptByNobody()
  @ApiOkResponse({
    type: Bag,
    description:
      'The bag with so many more pieces of this variant. A second time adds them once more: after a 500, or no answer, they ' +
      'may be in the bag, so read it before you add again. The first piece makes the bag, and brings its cookie. It is ' +
      'refused (409) at `/code` alone when no variant that is sold in this country has this code. Otherwise at `/pieces` ' +
      'when fewer are free (`not-enough`) or it would have more than 10 of them (`too-large`), and at the empty field when ' +
      'the bag would have more than 30 pieces. Those that cannot be bought any more count there too.',
  })
  async add(
    @Query({ schema: bagQuery }) asked: BagQuery,
    @Body({ schema: added }) sent: z.infer<typeof added>,
    @Req() question: Question,
    @Res({ passthrough: true }) reply: Reply,
  ): Promise<Bag> {
    return await this.change(asked, question, reply, (own) => this.bags.add(own, sent, new Date()))
  }

  // `PUT`, because the same one a second time changes nothing.
  @Put('lines')
  @KeptByNobody()
  @ApiOkResponse({
    type: Bag,
    description:
      'The bag with exactly so many pieces of this variant. 0 takes it out, and one that is not in the bag changes nothing. ' +
      'More than before are refused as when they are ' +
      'added. Fewer are not, also of a variant that is not sold any more.',
  })
  async set(
    @Query({ schema: bagQuery }) asked: BagQuery,
    @Body({ schema: setTo }) sent: z.infer<typeof setTo>,
    @Req() question: Question,
    @Res({ passthrough: true }) reply: Reply,
  ): Promise<Bag> {
    // Whoever has no bag takes nothing out of it, and gets no cookie for that.
    if (sent.pieces === 0 && this.cookieOf(question) === null) return this.bags.empty(asked.country)
    return await this.change(asked, question, reply, (own) => this.bags.set(own, sent, new Date()))
  }

  // `PUT`, because a second time changes nothing. And no form of another page can send one: this route has no body to check.
  @Put('checkout')
  @KeptByNobody()
  @ApiOkResponse({
    type: Checkout,
    description:
      'All pieces of the bag, held for 15 minutes. Opened again, it holds what is missing until the same end. It is refused ' +
      '(409) as a whole, and names each line that is in the way: at `/lines/0/code` (`unknown`) when it is not sold in this ' +
      'country any more, at `/lines/0/pieces` (`not-enough`) when fewer are free. An empty bag is refused at `/lines` ' +
      '(`missing`). For two minutes after its end it is refused with `/problems/checkout-over`, which says until when. A ' +
      'country that has no delivery or no way to pay yet has no checkout: `/problems/no-checkout` says why.',
  })
  async checkout(@Query({ schema: bagQuery }) asked: BagQuery, @Req() question: Question): Promise<Checkout> {
    const cookie = this.cookieOf(question)
    if (cookie === null) throw new EmptyBag()
    return await this.bags.checkout({ ...asked, cookie }, new Date())
  }

  /** The browser gets its cookie, for 30 days from now, once the change is kept. A refused one brings none. */
  private async change(asked: BagQuery, question: Question, reply: Reply, work: (own: Asked) => Promise<Bag>) {
    const cookie = this.cookieOf(question) ?? newCookie()
    const bag = await work({ ...asked, cookie })
    reply.header('Set-Cookie', cookieHeader(cookie, this.config.SHOP_URL))
    return bag
  }

  private cookieOf({ headers }: Question): string | null {
    return cookieIn(headers.cookie, this.config.SHOP_URL)
  }
}
