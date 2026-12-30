import { ApiProperty } from '@nestjs/swagger'
import { COUNTRIES, type Country } from '../../countries.js'
import { LANGUAGES, type Language } from '../../languages.js'

/** The most letters of a text. Measured with French sentences: so many stand on two lines of a phone 390 pixels wide. */
export const LONGEST_BAR = 100

export class BarText {
  @ApiProperty({ enum: LANGUAGES, enumName: 'Language' })
  language!: Language

  @ApiProperty({ type: String, nullable: true, example: 'Delivery in 2 to 4 working days.' })
  text!: string | null
}

export class BarOfCountry {
  @ApiProperty({ enum: Object.keys(COUNTRIES), enumName: 'Country' })
  country!: Country

  @ApiProperty({ type: [BarText], description: 'One for each language. Null: this one is empty.' })
  texts!: BarText[]
}

/** The bar on top of the shop, as staff write it: a text for each country in each language, saved together. */
export class Bar {
  @ApiProperty({ type: 'integer', description: 'Goes up with each save. A save sends back the one that was opened.' })
  version!: number

  @ApiProperty({ type: [BarOfCountry], description: 'One for each country that the shop sells in.' })
  countries!: BarOfCountry[]

  @ApiProperty({ type: 'integer', description: 'The most letters that a text may have.' })
  longest!: number

  @ApiProperty({
    enum: LANGUAGES,
    enumName: 'Language',
    description: 'The language whose text the shop shows where another one of the same country is empty.',
  })
  mainLanguage!: Language
}
