import { ApiProperty, type ApiPropertyOptions } from '@nestjs/swagger'
import { LANGUAGES, type Language } from '../../languages.js'

/** How a piece sits on the body, from close to wide. */
export const FITS = ['slim', 'regular', 'relaxed'] as const
export type Fit = (typeof FITS)[number]

const language = { enum: LANGUAGES, enumName: 'Language' } as const
const fit: ApiPropertyOptions = { enum: FITS, enumName: 'Fit', nullable: true }
const percent: ApiPropertyOptions = {
  type: 'integer',
  example: 80,
  description: 'All shares of one list together make 100.',
}
const height: ApiPropertyOptions = { type: 'integer', example: 178, description: 'In centimetres.' }

// ---- The shop: one language ----

export class ShopShare {
  @ApiProperty({ type: String, example: 'wool' })
  name!: string

  @ApiProperty(percent)
  percent!: number
}

/** A page says nothing about a fact that is null or an empty list. */
export class ShopFacts {
  @ApiProperty(fit)
  fit!: Fit | null

  @ApiProperty({ type: [ShopShare], description: 'What it is made of, the biggest share first.' })
  fabric!: ShopShare[]

  @ApiProperty({ type: [ShopShare], description: 'The same of its main lining.' })
  lining!: ShopShare[]

  @ApiProperty({ type: String, nullable: true, example: 'Wash by hand.' })
  care!: string | null

  @ApiProperty({ type: String, nullable: true, example: 'Portugal', description: 'The country where it was made.' })
  origin!: string | null
}

export class ShopModel {
  @ApiProperty(height)
  height!: number

  @ApiProperty({ type: String, example: 'S', description: 'The size that the model wears.' })
  size!: string
}

// ---- The admin: all three languages ----

export class Share {
  @ApiProperty({ type: String, example: 'wool', description: 'A code from `GET /api/admin/<shop>/facts`.' })
  fibre!: string

  @ApiProperty(percent)
  percent!: number
}

export class CareText {
  @ApiProperty(language)
  language!: Language

  @ApiProperty({ type: String, nullable: true })
  text!: string | null
}

export class AdminFacts {
  @ApiProperty(fit)
  fit!: Fit | null

  @ApiProperty({ type: [Share], description: 'What it is made of, the biggest share first.' })
  fabric!: Share[]

  @ApiProperty({ type: [Share], description: 'The same of its main lining.' })
  lining!: Share[]

  @ApiProperty({ type: [CareText], description: 'One for each language, also where the text is missing.' })
  care!: CareText[]

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'PT',
    description: 'The country where it was made: a code from `GET /api/admin/<shop>/facts`.',
  })
  origin!: string | null
}

export class Model {
  @ApiProperty(height)
  height!: number

  @ApiProperty({ type: String, format: 'uuid', description: 'The size that the model wears, from the shared list.' })
  sizeId!: string
}

class ChoiceName {
  @ApiProperty(language)
  language!: Language

  @ApiProperty({ type: String, example: 'wool' })
  name!: string
}

export class Choice {
  @ApiProperty({ type: String, example: 'wool' })
  code!: string

  @ApiProperty({ type: [ChoiceName], description: 'One for each language.' })
  names!: ChoiceName[]
}

export class FactChoices {
  @ApiProperty({ type: [Choice], description: 'The fibres that a label may name.' })
  fibres!: Choice[]

  @ApiProperty({ type: [Choice], description: 'Every country, by its two letters.' })
  countries!: Choice[]
}
