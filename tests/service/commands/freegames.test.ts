import { PermissionFlagsBits } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import {
  listFollowed,
  subscribeFreeGames,
  unfollow,
} from '../../../service/business-logic/notifications';
import { getFreeGamePages } from '../../../service/business-logic/offers';
import * as freegames from '../../../service/commands/freegames';
import type { Feed } from '../../../service/database/types/feeds-store.types';
import { NotFoundError, UserError } from '../../../service/helper/errors';
import { fakeSlash, firstReply } from '../../support/discord';
import { FeedKind } from '../../../service/database/types/feeds-store.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/business-logic/notifications');
vi.mock('../../../service/business-logic/offers');

const MANAGE = [PermissionFlagsBits.ManageGuild];
const feed = (overrides: Partial<Feed> = {}): Feed => ({
  id: 7,
  guildId: 'guild-1',
  channelId: 'chan-1',
  kind: FeedKind.FreeGames,
  target: 'epic',
  label: 'Juegos gratis de Epic',
  state: 'seeded',
  ...overrides,
});
const epicGame = {
  id: 'g1',
  title: 'Game',
  seller: undefined,
  url: undefined,
  imageUrl: undefined,
  startsAt: 1000,
  endsAt: 2000,
  normalPrice: undefined,
};

/** The embed the command answered with, as JSON. */
const replyEmbed = (editReply: ReturnType<typeof vi.fn>) =>
  (
    firstReply(editReply) as { embeds: { toJSON(): Record<string, unknown> }[] }
  ).embeds[0]?.toJSON();

useLanguage(Language.SpanishLatam);

describe('/freegames', () => {
  it('[ERROR] is only for who manages the server when it subscribes', async () => {
    const { interaction } = fakeSlash({ strings: { action: 'subscribe' } });

    await expect(freegames.execute(interaction)).rejects.toThrow(
      /Administrar servidor/,
    );
    expect(subscribeFreeGames).not.toHaveBeenCalled();
  });

  it('[ERROR] only works inside a server when it subscribes', async () => {
    const { interaction } = fakeSlash({
      strings: { action: 'subscribe' },
      guildId: null,
      permissions: MANAGE,
    });

    await expect(freegames.execute(interaction)).rejects.toThrow(/servidor/);
  });

  it('[ERROR] says the channel is only for the announcements', async () => {
    const { interaction } = fakeSlash({
      channels: { channel: { id: 'chan-9' } },
    });

    await expect(freegames.execute(interaction)).rejects.toThrow(UserError);
    expect(getFreeGamePages).not.toHaveBeenCalled();
  });

  it('[ERROR] says the server does not follow the free games', async () => {
    vi.mocked(listFollowed).mockReturnValue([feed({ kind: FeedKind.Youtube })]);
    const { interaction } = fakeSlash({
      strings: { action: 'unsubscribe' },
      permissions: MANAGE,
    });

    await expect(freegames.execute(interaction)).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(unfollow).not.toHaveBeenCalled();
  });

  it('[SUCCESS] shows what is free now by default, for anyone', async () => {
    vi.mocked(getFreeGamePages).mockResolvedValue([
      { game: epicGame, isFreeNow: true },
    ]);
    const { interaction, editReply } = fakeSlash({ guildId: null });

    await freegames.execute(interaction);

    expect(firstReply(editReply)).toMatchObject({
      embeds: [expect.anything()],
      components: [expect.anything()],
    });
  });

  it('[SUCCESS] subscribes in this channel and shows what is free now', async () => {
    vi.mocked(subscribeFreeGames).mockResolvedValue({
      feed: feed(),
      currentGames: [epicGame],
    });
    const { interaction, editReply } = fakeSlash({
      strings: { action: 'subscribe' },
      permissions: MANAGE,
    });

    await freegames.execute(interaction);

    expect(subscribeFreeGames).toHaveBeenCalledWith({
      guildId: 'guild-1',
      channelId: 'chan-1',
    });
    const embed = replyEmbed(editReply);
    expect(embed?.description).toContain('<#chan-1>');
    expect(embed?.fields).toHaveLength(1);
  });

  it('[SUCCESS] subscribes in the channel that was chosen, even if nothing is free', async () => {
    vi.mocked(subscribeFreeGames).mockResolvedValue({ feed: feed() });
    const { interaction, editReply } = fakeSlash({
      strings: { action: 'subscribe' },
      permissions: MANAGE,
      channels: { channel: { id: 'chan-9' } },
    });

    await freegames.execute(interaction);

    expect(subscribeFreeGames).toHaveBeenCalledWith({
      guildId: 'guild-1',
      channelId: 'chan-9',
    });
    expect(replyEmbed(editReply)?.fields).toBeUndefined();
  });

  it('[SUCCESS] stops announcing', async () => {
    vi.mocked(listFollowed).mockReturnValue([feed()]);
    const { interaction, editReply } = fakeSlash({
      strings: { action: 'unsubscribe' },
      permissions: MANAGE,
    });

    await freegames.execute(interaction);

    expect(unfollow).toHaveBeenCalledWith('guild-1', 7);
    expect(replyEmbed(editReply)?.description).toContain(
      'Ya no anuncio los juegos gratis',
    );
  });
});
