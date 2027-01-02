import { Body, Get, HttpCode, NotFoundException, Param, Post, Put, Query } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { code, MOST_COLOURS, MOST_VARIANTS, page } from '../../check-values.js'
import { AdminRoutes } from '../../shops/routes.js'
import { StockHistory, StockLines } from './answers.js'
import { pieces } from './pieces.js'
import { StockService } from './stock.service.js'

// PostgreSQL answers with small letters, and an id is found in the answer by them.
const oneVariant = z.object({ variantId: z.uuid().toLowerCase() })
const historyQuery = z.object(page)

/** At most one line for each variant of a product. */
const lines = <Line extends z.ZodType>(line: Line) =>
  z
    .array(line)
    .min(1, code('missing'))
    .max(MOST_COLOURS * MOST_VARIANTS, code('too-long'))
const moved = oneVariant.extend({ pieces: pieces(1) })
const counted = oneVariant.extend({ pieces: pieces(0), seen: pieces(0) })
const change = z.discriminatedUnion(
  'reason',
  [
    z.object({ reason: z.enum(['received', 'damaged']), lines: lines(moved) }),
    z.object({ reason: z.literal('counted'), lines: lines(counted) }),
  ],
  { error: ({ input }) => ((Object(input) as { reason?: unknown }).reason === undefined ? 'missing' : 'unknown') },
)
const levels = z.object({ lines: lines(oneVariant.extend({ lowLevel: pieces(0), seen: pieces(0) })) })

@AdminRoutes('stock')
export class AdminStockController {
  constructor(private readonly stock: StockService) {}

  @Post('changes')
  @HttpCode(200)
  @ApiOkResponse({
    type: StockLines,
    description:
      'The variants that were sent, with the pieces that are there now. `received` and `damaged` say how many came or ' +
      'went. `counted` says how many there are, and how many were on the screen (`seen`). A promised piece cannot be ' +
      'damaged, and no count goes below the promised ones.',
  })
  async change(@Body({ schema: change }) sent: z.infer<typeof change>): Promise<StockLines> {
    return {
      lines:
        sent.reason === 'counted'
          ? await this.stock.count(sent.lines)
          : await this.stock.addOrTake(sent.reason, sent.lines),
    }
  }

  // `PUT`, because the same one a second time changes nothing.
  @Put('low-levels')
  @ApiOkResponse({
    type: StockLines,
    description:
      'The variants that were sent, with their new low level. No piece moves, so the history gets no line. `seen` is the ' +
      'low level that was on the screen.',
  })
  async setLowLevels(@Body({ schema: levels }) sent: z.infer<typeof levels>): Promise<StockLines> {
    return { lines: await this.stock.setLowLevels(sent.lines) }
  }

  @Get(':variantId/history')
  @ApiOkResponse({ type: StockHistory, description: 'What happened to the stock of one variant.' })
  async history(
    @Param({ schema: oneVariant }) { variantId }: z.infer<typeof oneVariant>,
    @Query({ schema: historyQuery }) { page, size }: z.infer<typeof historyQuery>,
  ): Promise<StockHistory> {
    const history = await this.stock.history(variantId, page, size)
    if (!history) throw new NotFoundException('No variant has this id.')
    return history
  }
}
