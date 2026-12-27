import { config } from './config';

/**
 * Tells whether an unfinished feature is on. They are all off unless the variable
 * `FEATURE_FLAGS` lists them, which the deploy to production never does.
 *
 * @param name - Name of the flag.
 * @returns `true` when the variable lists it.
 */
export const isFeatureEnabled = (name: string): boolean =>
  (config.FEATURE_FLAGS ?? '').split(',').some(flag => flag.trim() === name);
