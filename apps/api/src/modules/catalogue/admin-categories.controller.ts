import { Body, Get, NotFoundException, Param, Post, Put } from '@nestjs/common'
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { code, version } from '../../check-values.js'
import { AdminRoutes } from '../../shops/routes.js'
import { Category, CategoryList } from './answers.js'
import { CategoriesService } from './categories.service.js'
import { areInEachLanguage, nameText } from './names.js'

const oneCategory = z.object({ id: z.uuid() })
const newCategory = z.object({
  parentId: z.uuid().nullable(),
  texts: z.array(nameText).refine(areInEachLanguage, code('not-valid')),
})
const savedCategory = newCategory.extend({ version })
const order = z.object({ categories: z.array(oneCategory.extend({ version })) })

@AdminRoutes('categories')
export class AdminCategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @ApiOkResponse({
    type: CategoryList,
    description: 'All categories of the shop. None is left out, also no empty one.',
  })
  list(): Promise<CategoryList> {
    return this.categories.list()
  }

  @Post()
  @ApiCreatedResponse({ type: Category, description: 'The new category, the last one in its level.' })
  add(@Body({ schema: newCategory }) sent: z.infer<typeof newCategory>): Promise<Category> {
    return this.categories.add(sent)
  }

  @Put()
  @ApiOkResponse({
    type: CategoryList,
    description: 'All categories in their new order. It counts within each level: none moves to another one here.',
  })
  saveOrder(@Body({ schema: order }) { categories }: z.infer<typeof order>): Promise<CategoryList> {
    return this.categories.saveOrder(categories)
  }

  @Put(':id')
  @ApiOkResponse({ type: Category, description: 'The category as it is now, with its new version.' })
  async save(
    @Param({ schema: oneCategory }) { id }: z.infer<typeof oneCategory>,
    @Body({ schema: savedCategory }) sent: z.infer<typeof savedCategory>,
  ): Promise<Category> {
    const saved = await this.categories.save(id, sent)
    if (!saved) throw new NotFoundException('No category has this id.')
    return saved
  }
}
