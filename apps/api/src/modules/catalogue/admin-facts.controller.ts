import { Controller, Get } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { FactChoices } from './facts-answers.js'
import { factChoices } from './facts.js'

@Controller('admin/facts')
export class AdminFactsController {
  @Get()
  @ApiOkResponse({
    type: FactChoices,
    description: 'What staff choose from for the facts of a product: the fibres and the countries, in every language.',
  })
  list(): FactChoices {
    return factChoices
  }
}
