import { Body, Get, Put } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { code, country, language, oneForEach, textOrNone, version } from '../../check-values.js'
import { COUNTRIES, type Country } from '../../countries.js'
import { LANGUAGES } from '../../languages.js'
import { AdminRoutes } from '../../shops/routes.js'
import { Bar, LONGEST_BAR } from './bar.js'
import { BarService } from './bar.service.js'

const barText = z.object({ language, text: textOrNone(LONGEST_BAR) })
const ofCountry = z.object({
  country,
  texts: z.array(barText).refine(oneForEach('language', LANGUAGES), code('not-valid')),
})
const countries = Object.keys(COUNTRIES) as Country[]
const savedBar = z.object({
  version,
  countries: z.array(ofCountry).refine(oneForEach('country', countries), code('not-valid')),
})

@AdminRoutes('bar')
export class AdminBarController {
  constructor(private readonly bar: BarService) {}

  @Get()
  @ApiOkResponse({ type: Bar, description: 'The bar on top of the shop, for each country in each language.' })
  one(): Promise<Bar> {
    return this.bar.whole()
  }

  @Put()
  @ApiOkResponse({ type: Bar, description: 'The bar as it is now, with its new version.' })
  save(@Body({ schema: savedBar }) sent: z.infer<typeof savedBar>): Promise<Bar> {
    return this.bar.save(sent)
  }
}
