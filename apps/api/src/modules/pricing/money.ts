import { ApiProperty } from '@nestjs/swagger'

export class Money {
  @ApiProperty({ type: 'integer', example: 1999, description: 'In the smallest coin: 1999 with EUR is 19.99 euros.' })
  amount!: number

  @ApiProperty({ type: String, example: 'EUR', description: 'Three letters, as in ISO 4217.' })
  currency!: string
}
