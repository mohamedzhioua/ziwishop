import { Controller, Get, Header, Query } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { country } from '../check-values.js'
import { HomeNumbers, HomeTasks } from './answers.js'
import { HomeService } from './home.service.js'

const oneCountry = z.object({ country })

/** For staff, as the orders. */
@Controller('admin/home')
export class AdminHomeController {
  constructor(private readonly home: HomeService) {}

  @Get('tasks')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: HomeTasks, description: 'What waits for staff.' })
  tasks(): Promise<HomeTasks> {
    return this.home.tasks()
  }

  @Get('numbers')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({
    type: HomeNumbers,
    description:
      'How one country sells, in 30 days beside the 30 before. An order counts on the day it was made, as it is now: ' +
      'paid or not, and not when it is cancelled.',
  })
  numbers(@Query({ schema: oneCountry }) { country }: z.infer<typeof oneCountry>): Promise<HomeNumbers> {
    return this.home.numbers(country, new Date())
  }
}
