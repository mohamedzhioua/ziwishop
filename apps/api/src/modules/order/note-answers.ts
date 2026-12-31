import { ApiProperty } from '@nestjs/swagger'
import { LANGUAGES, type Language } from '../../languages.js'

const NOTE_EMAIL_STATES = ['waiting', 'sent', 'given-up'] as const
type NoteEmailState = (typeof NOTE_EMAIL_STATES)[number]

const moment = { type: String, format: 'date-time' } as const

export class NoteEmail {
  @ApiProperty({
    enum: NOTE_EMAIL_STATES,
    enumName: 'NoteEmailState',
    description: '`waiting`: it is on its way, or is tried again for a day. `given-up`: the customer does not have it.',
  })
  state!: NoteEmailState

  @ApiProperty({ ...moment, nullable: true, description: 'When it was sent or given up. Null while it waits.' })
  moment!: Date | null
}

export class OrderNote {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty(moment)
  writtenAt!: Date

  @ApiProperty({ type: String, example: 'Rang once. Nobody there.', description: 'As it was typed, with its lines.' })
  text!: string

  @ApiProperty({ type: NoteEmail, nullable: true, description: 'Null: it is for staff alone.' })
  email!: NoteEmail | null
}

export class OrderNotes {
  @ApiProperty({ type: [OrderNote], description: 'The newest first.' })
  notes!: OrderNote[]
}

/** The e-mail of a note as it will go out. */
export class NoteLook {
  @ApiProperty({ type: String, example: 'amal@example.com' })
  to!: string

  @ApiProperty({ enum: LANGUAGES, enumName: 'Language', description: 'That of the purchase.' })
  language!: Language

  @ApiProperty({ type: String, example: 'About your order K7MP-3XQ9' })
  subject!: string

  @ApiProperty({ type: String, description: 'A whole page of HTML. It has no script and loads nothing.' })
  html!: string

  @ApiProperty({ type: String, description: 'The same for programs that show no HTML.' })
  text!: string

  @ApiProperty({ type: String, description: 'A mark of all this and of the order. Who sends the note sends it back.' })
  seen!: string
}
