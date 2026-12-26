import { defineConfig as ormConfig } from '@prisma/orm-postgres/config'
import { definePrismaConfig } from 'prisma/config'

// The database of `compose.yaml`. This file reads no setting: any other database gets its address with `--db`.
export default definePrismaConfig({
  orm: ormConfig({
    contract: './src/database/contract.prisma',
    db: { connection: 'postgresql://ziwi:ziwi@127.0.0.1:5435/ziwi' },
  }),
})
