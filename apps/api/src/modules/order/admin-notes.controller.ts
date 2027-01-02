import { Body, Get, Header, HttpCode, Param, Post } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { lines, missingOr, text } from '../../check-values.js'
import { AdminRoutes } from '../../shops/routes.js'
import { NoteLook, OrderNote, OrderNotes } from './note-answers.js'
import { NotesService } from './notes.service.js'

const ofOrder = z.object({ id: z.uuid().toLowerCase() })
const looked = z.object({ text: lines(2000) })
const written = z.object({ key: z.uuid(missingOr('not-valid')).toLowerCase(), ...looked.shape })
const sent = written.extend({ seen: text(100) })

/**
 * For staff, as the orders. A note for staff alone and one for the customer have an address each: no wrong word in a body
 * can send what was meant for staff.
 */
@AdminRoutes('orders/:id/notes')
export class AdminNotesController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: OrderNotes, description: 'All notes of one order.' })
  all(@Param({ schema: ofOrder }) { id }: z.infer<typeof ofOrder>): Promise<OrderNotes> {
    return this.notes.ofOrder(id)
  }

  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: OrderNote,
    description:
      'Keeps a note for staff alone. The page makes a new `key` for each note that somebody begins: the same one again ' +
      'writes nothing more, and `taken` at `/key` says that another note has it.',
  })
  write(
    @Param({ schema: ofOrder }) { id }: z.infer<typeof ofOrder>,
    @Body({ schema: written }) note: z.infer<typeof written>,
  ): Promise<OrderNote> {
    return this.notes.write(id, note, new Date())
  }

  @Post('look')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: NoteLook,
    description:
      'The e-mail of a note as it will go out, in the language of the purchase around the words of staff. Nothing is ' +
      'written or sent. `/problems/no-address`: the order has none, so no e-mail can go out.',
  })
  look(
    @Param({ schema: ofOrder }) { id }: z.infer<typeof ofOrder>,
    @Body({ schema: looked }) { text }: z.infer<typeof looked>,
  ): Promise<NoteLook> {
    return this.notes.look(id, text)
  }

  @Post('send')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: OrderNote,
    description:
      'Keeps a note for the customer and sends its e-mail, exactly as `look` showed it. `changed` at `/seen`: it would be ' +
      'another one now, or the order was cancelled or got another e-mail since, so staff look again. `key` as for a note for ' +
      'staff alone.',
  })
  send(
    @Param({ schema: ofOrder }) { id }: z.infer<typeof ofOrder>,
    @Body({ schema: sent }) note: z.infer<typeof sent>,
  ): Promise<OrderNote> {
    return this.notes.send(id, note, new Date())
  }
}
