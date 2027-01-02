import { Body, Get, Param, Put } from '@nestjs/common'
import { ApiOkResponse } from '@nestjs/swagger'
import { z } from 'zod'
import { country, missingOr, version, wholeNumberFrom } from '../../check-values.js'
import { CURRENCIES } from '../../currencies.js'
import { AdminRoutes } from '../../shops/routes.js'
import { AllCountrySettings, CountrySettings } from './country-rule.js'
import { CountryRulesService } from './country-rules.service.js'

/** Other than a price it may be 0: then it costs nothing. */
const cost = z.object(
  { currency: z.enum(CURRENCIES, missingOr('unknown')), amount: wholeNumberFrom(0) },
  missingOr('not-valid'),
)
const params = z.object({ country })
const savedRule = z.object({
  version: version.nullable(),
  delivery: cost,
  // Null: no delivery is ever free. To leave it out is a mistake.
  freeFrom: cost.nullable(),
  // An order keeps it for good. More than a year is a slip of the finger.
  returnDays: wholeNumberFrom(1, 365),
  returnFee: cost,
})

@AdminRoutes('countries')
export class AdminCountriesController {
  constructor(private readonly rules: CountryRulesService) {}

  @Get()
  @ApiOkResponse({
    type: AllCountrySettings,
    description: 'What each country asks for a delivery and a return, beside its tax rate and its ways to pay.',
  })
  list(): Promise<AllCountrySettings> {
    return this.rules.all()
  }

  @Put(':country')
  @ApiOkResponse({
    type: CountrySettings,
    description:
      'This country as it is now, with its new version. `version` is the one that was opened, and null when there was no rule ' +
      'yet. It is refused (409) at `/version` (`changed`) when somebody has saved another one since then, and at ' +
      '`/delivery/currency` (`unknown`) when an amount is not in the currency of this country.',
  })
  save(
    @Param({ schema: params }) { country }: z.infer<typeof params>,
    @Body({ schema: savedRule }) { version, ...rule }: z.infer<typeof savedRule>,
  ): Promise<CountrySettings> {
    return this.rules.save(country, version, rule)
  }
}
