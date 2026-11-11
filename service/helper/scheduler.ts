import { logger } from './logger';
import type { Job } from './types/scheduler.types';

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
    if (running) {
      return;
    }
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
  if (timer) {
    clearInterval(timer);
  }
  timers.delete(name);
}

/** Stops every job. */
export function stopAllJobs(): void {
  for (const name of [...timers.keys()]) {
    stopJob(name);
  }
}
