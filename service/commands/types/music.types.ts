/** Start of the `customId` of every button of the player. */
export const MUSIC_BUTTON_PREFIX = 'music:';

/** What the buttons under the player do. */
export const MUSIC_BUTTON_ACTIONS = ['pause', 'skip', 'stop', 'loop'] as const;

export type MusicButtonAction = (typeof MUSIC_BUTTON_ACTIONS)[number];
