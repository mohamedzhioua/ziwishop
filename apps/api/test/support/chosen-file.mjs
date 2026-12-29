// The types and what each is for: chosen-file.d.mts.
import { File } from 'node:buffer'
import { readFileSync } from 'node:fs'
import path from 'node:path'

export const photograph = readFileSync(path.resolve(import.meta.dirname, '../../../storefront/public/sample/hero.jpg'))

export const chosenFile = (name, type = 'image/jpeg', content = 'bytes') => new File([content], name, { type })
