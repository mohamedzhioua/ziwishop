import { ApiProperty } from '@nestjs/swagger'
import { LANGUAGES, type Language } from '../../languages.js'

/** A picture as it was sent, the right way up. Its files are at `/api/admin/<shop>/pictures/<id>/<width>.webp`. */
export class AdminPicture {
  @ApiProperty({ type: String, format: 'uuid' })
  id!: string

  @ApiProperty({ type: 'integer', example: 4000 })
  width!: number

  @ApiProperty({ type: 'integer', example: 6000 })
  height!: number
}

export class PictureText {
  @ApiProperty({ enum: LANGUAGES, enumName: 'Language' })
  language!: Language

  @ApiProperty({ type: String, nullable: true, example: 'From behind' })
  text!: string | null
}

/** A picture on the page of its product. */
export class ColourPicture extends AdminPicture {
  @ApiProperty({ type: [PictureText], description: 'What it shows. One for each language, also where it is missing.' })
  texts!: PictureText[]
}
