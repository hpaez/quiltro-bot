/** Something the bot does again and again in the background. */
export interface Job {
  /** Tells jobs apart in the log, and starting a job again replaces the one with its name. */
  name: string;
  /** Milliseconds between the end of one run and the start of the next. */
  everyMs: number;
  /** The work of each turn; a failure is logged and the job goes on. */
  run: () => unknown;
}
