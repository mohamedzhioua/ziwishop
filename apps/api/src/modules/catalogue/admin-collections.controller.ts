import { Body, Get, NotFoundException, Param, Post, Put } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { code, version } from '../../check-values.js'
import { AdminRoutes } from '../../shops/routes.js'
import { Collection, CollectionList } from './answers.js'
import { CollectionsService } from './collections.service.js'
import { areInEachLanguage, nameText } from './names.js'

const oneCollection = z.object({ id: z.uuid() })
const newCollection = z.object({ texts: z.array(nameText).refine(areInEachLanguage, code('not-valid')) })
const savedCollection = newCollection.extend({ version })
const order = z.object({ collections: z.array(oneCollection.extend({ version })) })

@AdminRoutes('collections')
export class AdminCollectionsController {
  constructor(private readonly collections: CollectionsService) {}

  @Get()
  @ApiOkResponse({
    type: CollectionList,
    description: 'All collections of the shop. None is left out, also no empty one.',
  })
  list(): Promise<CollectionList> {
    return this.collections.list()
  }

  @Post()
  @ApiCreatedResponse({ type: Collection, description: 'The new collection, the last one of the list.' })
  add(@Body({ schema: newCollection }) { texts }: z.infer<typeof newCollection>): Promise<Collection> {
    return this.collections.add(texts)
  }

  @Put()
  @ApiOkResponse({ type: CollectionList, description: 'All collections in their new order.' })
  saveOrder(@Body({ schema: order }) { collections }: z.infer<typeof order>): Promise<CollectionList> {
    return this.collections.saveOrder(collections)
  }

  @Put(':id')
  @ApiOkResponse({ type: Collection, description: 'The collection as it is now, with its new version.' })
  async save(
    @Param({ schema: oneCollection }) { id }: z.infer<typeof oneCollection>,
    @Body({ schema: savedCollection }) sent: z.infer<typeof savedCollection>,
  ): Promise<Collection> {
    const saved = await this.collections.save(id, sent)
    if (!saved) throw new NotFoundException('No collection has this id.')
    return saved
  }
}
