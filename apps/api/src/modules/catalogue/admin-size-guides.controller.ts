import { Body, Get, NotFoundException, Param, Post, Put } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { code, millimetres, MOST_SIZES, version } from '../../check-values.js'
import { AdminRoutes } from '../../shops/routes.js'
import { areInEachLanguage, nameText } from './names.js'
import { SizeGuide, SizeGuideList } from './size-guide-answers.js'
import { SizeGuidesService } from './size-guides.service.js'

const oneGuide = z.object({ id: z.uuid() })
/** More than any garment has. */
const MOST_MEASURES = 100

const texts = z.array(nameText).refine(areInEachLanguage, code('not-valid'))
const measure = z.object({
  id: z.uuid().optional(),
  texts,
  measurements: z.array(z.object({ sizeId: z.uuid(), millimetres })).max(MOST_SIZES, code('too-long')),
})
const newGuide = z.object({ texts, measures: z.array(measure).max(MOST_MEASURES, code('too-long')) })
const savedGuide = newGuide.extend({ version })

@AdminRoutes('size-guides')
export class AdminSizeGuidesController {
  constructor(private readonly sizeGuides: SizeGuidesService) {}

  @Get()
  @ApiOkResponse({ type: SizeGuideList, description: 'All size guides, each with its whole table.' })
  list(): Promise<SizeGuideList> {
    return this.sizeGuides.list()
  }

  @Post()
  @ApiCreatedResponse({ type: SizeGuide, description: 'The new size guide. No product names it yet.' })
  add(@Body({ schema: newGuide }) sent: z.infer<typeof newGuide>): Promise<SizeGuide> {
    return this.sizeGuides.add(sent)
  }

  @Put(':id')
  @ApiOkResponse({ type: SizeGuide, description: 'The size guide as it is now, with its new version.' })
  async save(
    @Param({ schema: oneGuide }) { id }: z.infer<typeof oneGuide>,
    @Body({ schema: savedGuide }) sent: z.infer<typeof savedGuide>,
  ): Promise<SizeGuide> {
    const saved = await this.sizeGuides.save(id, sent)
    if (!saved) throw new NotFoundException('No size guide has this id.')
    return saved
  }
}
