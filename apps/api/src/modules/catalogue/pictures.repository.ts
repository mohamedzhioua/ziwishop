import { Injectable } from '@nestjs/common'
import { Database, type Transaction } from '../../database/database.js'
import type { Language } from '../../languages.js'

/** A picture of a colour as the database has it. Only the texts that somebody wrote have a row. */
export interface StoredPicture {
  id: string
  width: number
  height: number
  texts: { language: string; text: string | null }[]
}

/** The only code that reads or writes the table of pictures. */
@Injectable()
export class PicturesRepository {
  constructor(private readonly database: Database) {}

  /** The files of a picture come before its row and need its id. The database makes this one too (decision 0022). */
  async newId(): Promise<string> {
    const { client } = this.database
    const id = client.raw.sql`SELECT uuidv7() AS id`.returnsRow({ id: 'pg/uuid@1' }).build()
    return (await client.query(id).firstOrThrow()).id
  }

  /** Puts a picture at the end of its colour. The caller holds the row of the product, so nobody else takes this place. */
  async add(picture: { id: string; colourId: string; width: number; height: number }, tx: Transaction) {
    const { Picture } = tx.orm.public
    const last = await Picture.where({ colourId: picture.colourId })
      .orderBy((picture) => picture.place.desc())
      .select('place')
      .first()
    await Picture.create({ ...picture, place: (last?.place ?? 0) + 1 })
  }

  async isKept(id: string, tx: Transaction): Promise<boolean> {
    return (await tx.orm.public.Picture.where({ id }).select('id').first()) !== null
  }

  /** The colour of a picture. Nothing: no picture has this id. */
  async colourOf(id: string, tx: Transaction): Promise<string | undefined> {
    return (await tx.orm.public.Picture.where({ id }).select('colourId').first())?.colourId
  }

  /** False: no picture has this id. The texts of a picture go with it. */
  async takeAway(id: string, tx: Transaction): Promise<boolean> {
    return (await tx.orm.public.Picture.where({ id }).deleteAndCount()) === 1
  }

  /** Gives the pictures of one colour the order of this list, and each of them these texts. */
  async write(
    pictures: { id: string; texts: { language: Language; text: string | null }[] }[],
    tx: Transaction,
  ): Promise<void> {
    if (pictures.length === 0) return
    const { Picture, PictureText } = tx.orm.public
    for (const [at, { id }] of pictures.entries()) await Picture.where({ id }).updateFirst({ place: at + 1 })
    await PictureText.where((row) => row.pictureId.in(pictures.map(({ id }) => id))).deleteAll()
    const written = pictures.flatMap(({ id, texts }) => texts.map((text) => ({ pictureId: id, ...text })))
    await PictureText.createAll(written.filter(({ text }) => text !== null))
  }
}
