import { Logger } from '@nestjs/common'
import { loadConfig } from './config.js'
import { createApp } from './create-app.js'
import { Database } from './database/database.js'
import { UnsafeDatabase } from './database/shop-pool.js'
import { jobsOf } from './jobs.js'
import { WorkList } from './work-list.js'

const config = loadConfig(process.env)
const app = await createApp(config)
// Asked to stop, it answers what it was asked, and ends the jobs that have begun.
app.enableShutdownHooks()
if (config.MAIL_URL === '') new Logger('Mail').warn('MAIL_URL is empty: no e-mail is sent, and each order says so.')

/** The API starts without a database, and works once there is one. With one that keeps no shop from another it ends, and says why. */
async function checkDatabase(): Promise<void> {
  try {
    await app.get(Database).ping()
  } catch (error) {
    if (!(error instanceof UnsafeDatabase)) throw error
    new Logger('Database').fatal(error.message)
    process.exit(1)
  }
}
await checkDatabase().catch(() => undefined)
await app.listen(config.PORT, config.HOST)
await app.get(WorkList).start(jobsOf(app), checkDatabase)
