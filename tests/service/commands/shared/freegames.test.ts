import type { ButtonInteraction } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import { getFreeGamePages } from '../../../../service/business-logic/offers';
import type { FreeGamePage } from '../../../../service/business-logic/types/feeds.types';
import { handleButton } from '../../../../service/commands/shared/buttons';
import { handleFreeGamesButton } from '../../../../service/commands/shared/freegames-buttons';
import { buildFreeGamesMessage } from '../../../../service/commands/shared/freegames-message';
import { UserError } from '../../../../service/helper/errors';
import { Language, useLanguage } from '../../../support/i18n';

vi.mock('../../../../service/business-logic/offers');
vi.mock('../../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const page = (id: string, url?: string): FreeGamePage => ({
  game: {
    id,
    title: `Game ${id}`,
    seller: undefined,
    url,
    imageUrl: undefined,
    startsAt: 1000,
    endsAt: 2000,
    normalPrice: undefined,
  },
  isFreeNow: true,
});

const pages = [page('a', 'https://store.test/a'), page('b'), page('c')];

interface Sent {
  embeds: { toJSON: () => { title?: string; description?: string } }[];
  components: {
    toJSON: () => {
      components: { custom_id?: string; disabled?: boolean; url?: string }[];
    };
  }[];
}

/**
 * Reads the buttons of a message.
 *
 * @param message - The message.
 * @returns Id (or link) and disabled flag of each button.
 */
const buttons = (message: unknown) =>
  (message as Sent).components[0]
    ?.toJSON()
    .components.map(button => [
      button.custom_id ?? button.url,
      button.disabled,
    ]);

/**
 * Reads the title of the embed of a message.
 *
 * @param message - The message.
 * @returns The title.
 */
const title = (message: unknown) => (message as Sent).embeds[0]?.toJSON().title;

/**
 * A press on a button with the given id.
 *
 * @param customId - Id of the button.
 * @returns The press and the functions that record how it was answered.
 */
function press(customId: string) {
  const update = vi.fn((message: unknown) => Promise.resolve(message));
  const reply = vi.fn(() => Promise.resolve());
  const interaction = {
    customId,
    user: { id: 'user-1' },
    update,
    reply,
  } as unknown as ButtonInteraction;

  return { interaction, update, reply };
}

useLanguage(Language.SpanishLatam);

describe('buildFreeGamesMessage', () => {
  it('[ERROR] says there is nothing free, without buttons', () => {
    const message = buildFreeGamesMessage([], 0);

    expect((message as unknown as Sent).embeds[0]?.toJSON().description).toBe(
      'Ahora no hay juegos gratis.',
    );
    expect(message.components).toEqual([]);
  });

  it.each([
    [-5, 'Game a'],
    [99, 'Game c'],
  ])('[ERROR] shows the nearest page for page %s', (index, expected) => {
    expect(title(buildFreeGamesMessage(pages, index))).toBe(expected);
  });

  it('[SUCCESS] shows the first page with back disabled and the link to the store', () => {
    const message = buildFreeGamesMessage(pages, 0);

    expect(title(message)).toBe('Game a');
    expect(buttons(message)).toEqual([
      ['freegames:-1', true],
      ['freegames:1', false],
      ['https://store.test/a', undefined],
    ]);
  });

  it('[SUCCESS] shows the last page with forward disabled and no link when the game has no page', () => {
    expect(buttons(buildFreeGamesMessage(pages, 2))).toEqual([
      ['freegames:1', false],
      ['freegames:3', true],
    ]);
  });
});

describe('handleFreeGamesButton', () => {
  it('[ERROR] ignores a button that is not a page', async () => {
    const { interaction, update } = press('freegames:next');

    await handleFreeGamesButton(interaction);

    expect(update).not.toHaveBeenCalled();
  });

  it('[ERROR] tells only who pressed when Epic fails', async () => {
    vi.mocked(getFreeGamePages).mockRejectedValue(new UserError('🛠️ Epic'));
    const { interaction, reply } = press('freegames:1');

    await handleFreeGamesButton(interaction);

    expect(reply).toHaveBeenCalledWith(
      expect.objectContaining({ content: '🛠️ Epic' }),
    );
  });

  it('[SUCCESS] turns to the page of the button, in the same message', async () => {
    vi.mocked(getFreeGamePages).mockResolvedValue(pages);
    const { interaction, update } = press('freegames:1');

    await handleButton(interaction);

    expect(title(update.mock.calls[0]?.[0])).toBe('Game b');
  });
});
