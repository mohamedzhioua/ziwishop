import { Body, Get, Put } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { code, MOST_SIZES, version } from '../../check-values.js'
import { AdminRoutes } from '../../shops/routes.js'
import { SizeList } from './answers.js'
import { CatalogueService } from './catalogue.service.js'
import { sharedName, sizeTexts } from './size-names.js'

const size = z
  .object({
    id: z.uuid().optional(),
    version: version.optional(),
    name: sharedName,
    // Left out: the size has none, or the save is refused.
    texts: sizeTexts.optional(),
  })
  // Only a new size has no version, and it has no id either.
  .refine(({ id, version }) => !id || version, { ...code('missing'), path: ['version'] })
const sizeList = z.object({ sizes: z.array(size).max(MOST_SIZES, code('too-long')) })

@AdminRoutes('sizes')
export class AdminSizesController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get()
  @ApiOkResponse({ type: SizeList, description: 'The sizes that all products share.' })
  list(): Promise<SizeList> {
    return this.catalogue.sizeList()
  }

  @Put()
  @ApiOkResponse({ type: SizeList, description: 'The list as it is now. A size that was sent without an id is new.' })
  save(@Body({ schema: sizeList }) { sizes }: z.infer<typeof sizeList>): Promise<SizeList> {
    return this.catalogue.saveSizes(sizes)
  }
}
