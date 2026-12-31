import { loadConfig } from './config.js'
import { createApp } from './create-app.js'
import { jobsOf } from './jobs.js'
import { WorkList } from './work-list.js'

const config = loadConfig(process.env)
const app = await createApp(config)
// Asked to stop, it answers what it was asked, and ends the jobs that have begun.
app.enableShutdownHooks()
await app.listen(config.PORT, config.HOST)
await app.get(WorkList).start(jobsOf(app))
