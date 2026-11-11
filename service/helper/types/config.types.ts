import type { z } from 'zod';
import type { configSchema } from '../config';

/** The settings of the bot, checked and with their defaults filled in. */
export type Config = z.infer<typeof configSchema>;
