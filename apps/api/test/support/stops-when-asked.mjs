// A test loads this into the built API (`--import`): as soon as the file is there that `STOP_FILE` names, the API gets the
// signal with which a server ends it. Windows has no such signal. There only the listeners of the program are called.
import { existsSync } from 'node:fs'

const look = setInterval(() => {
  if (!existsSync(process.env.STOP_FILE)) return
  clearInterval(look)
  if (process.platform === 'win32') process.emit('SIGTERM')
  else process.kill(process.pid, 'SIGTERM')
}, 200)
look.unref()
