import { ApiProperty } from '@nestjs/swagger'
import { LANGUAGES, type Language } from '../../languages.js'

const language = { enum: LANGUAGES, enumName: 'Language' } as const
const inEachLanguage = 'One for each language, also where the text is missing.'

// ---- The admin: all three languages ----

export class SizeGuideText {
  @ApiProperty(language)
  language!: Language

  @ApiProperty({ type: String, nullable: true })
  name!: string | null
}

/** One cell of the table. */
export class Measurement {
  @ApiProperty({ type: String, format: 'uuid', description: 'A size in the list that all products share.' })
  sizeId!: string

  @ApiProperty({
    type: 'integer',
    nullable: true,
    example: 545,
    description: 'Whole millimetres: 545 is 54.5 cm. Null: nobody has measured it.',
  })
  millimetres!: number | null
}

/** One column of the table. */
export class Measure {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({ type: [SizeGuideText], description: inEachLanguage })
  texts!: SizeGuideText[]

  @ApiProperty({
    type: [Measurement],
    description: 'From the smallest size to the largest. Every measure of a guide has the same sizes.',
  })
  measurements!: Measurement[]
}

/** What the page of one size guide shows and saves. It measures the garment, not the body. */
export class SizeGuide {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({
    type: 'integer',
    example: 1,
    description: 'Goes up with each save. A save sends back the one it opened.',
  })
  version!: number

  @ApiProperty({ type: [SizeGuideText], description: inEachLanguage })
  texts!: SizeGuideText[]

  @ApiProperty({ type: [Measure], description: 'In the order in which the shop shows them.' })
  measures!: Measure[]
}

export class SizeGuideList {
  @ApiProperty({ type: [SizeGuide], description: 'The newest first.' })
  sizeGuides!: SizeGuide[]

  @ApiProperty({ ...language, description: 'The language in which each name must always be there.' })
  mainLanguage!: Language
}

// ---- The shop: one language ----

export class MeasuredSize {
  @ApiProperty({ type: String, example: 'M' })
  size!: string

  @ApiProperty({
    type: 'array',
    items: { type: 'integer', nullable: true },
    example: [545, null],
    description: 'One for each measure, in their order, in whole millimetres. Null: nobody has measured it.',
  })
  millimetres!: (number | null)[]
}

export class ShopSizeGuide {
  @ApiProperty({ type: String, example: 'Knitwear' })
  name!: string

  @ApiProperty({ type: [String], example: ['Chest width', 'Length'] })
  measures!: string[]

  @ApiProperty({ type: [MeasuredSize], description: 'From the smallest to the largest.' })
  sizes!: MeasuredSize[]
}
