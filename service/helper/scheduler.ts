import { logger } from './logger';

/** Something the bot does again and again in the background. */
export interface Job {
  /** Tells jobs apart in the log, and starting a job again replaces the one with its name. */
  name: string;
  /** Milliseconds between the end of one run and the start of the next. */
  everyMs: number;
  run: () => unknown;
}

const timers = new Map<string, NodeJS.Timeout>();

/**
 * Starts a job. A run that is still going when the next one is due is not repeated on top of
 * itself, and a run that fails is logged and tried again on the next turn.
 *
 * @param job - The job.
 */
export function startJob(job: Job): void {
  stopJob(job.name);

  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;

    Promise.resolve()
      .then(job.run)
      .catch((error: unknown) => {
        logger.error(`Job "${job.name}" failed`, error);
      })
      .finally(() => {
        running = false;
      });
  }, job.everyMs);
  // A job must never keep the process alive on its own.
  timer.unref();

  timers.set(job.name, timer);
}

/**
 * Stops a job.
 *
 * @param name - The name it was started with.
 */
export function stopJob(name: string): void {
  const timer = timers.get(name);
  if (timer) clearInterval(timer);
  timers.delete(name);
}

/** Stops every job. */
export function stopAllJobs(): void {
  for (const name of [...timers.keys()]) stopJob(name);
}
