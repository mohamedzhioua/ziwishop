/** What the program knows of a kind of work before anybody does it. What it does stands in `jobs.ts`. */
export interface Kind {
  /** When it is due: the five fields of cron, in the time of Tunis. Without it, only `add` brings one. */
  every?: string
  /**
   * How many times it is tried in all, and how many seconds lie between two. The first try that fails after all that time is the
   * last one too, also when there were fewer. Without it: three times, at once.
   */
  tries?: { times: number; apart: number }
}

/**
 * Every ten minutes for a whole day. A mail server that is down for a night, or a wrong password that somebody corrects in
 * the morning, loses no e-mail. After a day the buyer has long asked, and staff have to see that it did not go out.
 */
const AN_EMAIL = { tries: { times: 145, apart: 600 } }

/** Every job of the API. */
export const JOBS = {
  'free-what-ran-out': { every: '* * * * *' },
  'forget-browsers': { every: '30 3 * * *' },
  'delete-old-bags': { every: '30 3 * * *' },
  'send-order-email': AN_EMAIL,
  'send-note-email': AN_EMAIL,
} as const satisfies Record<string, Kind>

export type JobName = keyof typeof JOBS
