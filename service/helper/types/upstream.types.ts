import type { MessageKey, TranslateOptions } from '../../i18n/types/i18n.types';

/** The message a user sees when an external API fails: its key, or its key with the values of its placeholders. */
export type UpstreamMessage = MessageKey | TranslateOptions;
