import { PermissionFlagsBits } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import {
  listFollowed,
  subscribeTwitch,
  subscribeYoutube,
  unfollow,
} from '../../../service/business-logic/notifications';
import * as notify from '../../../service/commands/notify';
import type { Feed } from '../../../service/database/types/feeds-store.types';
import { NotFoundError } from '../../../service/helper/errors';
import { fakeSlash, firstReply } from '../../support/discord';

vi.mock('../../../service/business-logic/notifications');

const MANAGE = [PermissionFlagsBits.ManageGuild];
const feed = (overrides: Partial<Feed> = {}): Feed => ({
  id: 3,
  guildId: 'guild-1',
  channelId: 'chan-1',
  kind: 'youtube',
  target: 'UC1',
  label: 'Ana TV',
  state: 'seeded',
  ...overrides,
});

describe('/notify', () => {
  it('[ERROR] is only for who manages the server', async () => {
    const { interaction } = fakeSlash({ subcommand: 'list' });

    await expect(notify.execute(interaction)).rejects.toThrow(
      /Administrar servidor/,
    );
  });

  it('[ERROR] only works inside a server', async () => {
    const { interaction } = fakeSlash({
      subcommand: 'list',
      guildId: null,
      permissions: MANAGE,
    });

    await expect(notify.execute(interaction)).rejects.toThrow(/servidor/);
  });

  it('[ERROR] lets the error of something that is not followed go through', async () => {
    vi.mocked(unfollow).mockImplementationOnce(() => {
      throw new NotFoundError('no está');
    });
    const { interaction } = fakeSlash({
      subcommand: 'remove',
      integers: { id: 9 },
      permissions: MANAGE,
    });

    await expect(notify.execute(interaction)).rejects.toThrow('no está');
  });

  it('[SUCCESS] lists what the server follows', async () => {
    vi.mocked(listFollowed).mockReturnValue([feed()]);
    const { interaction, editReply } = fakeSlash({
      subcommand: 'list',
      permissions: MANAGE,
    });

    await notify.execute(interaction);

    expect(listFollowed).toHaveBeenCalledWith('guild-1');
    expect(firstReply(editReply)).toMatchObject({
      embeds: [expect.anything()],
    });
  });

  it('[SUCCESS] stops following', async () => {
    const { interaction, editReply } = fakeSlash({
      subcommand: 'remove',
      integers: { id: 3 },
      permissions: MANAGE,
    });

    await notify.execute(interaction);

    expect(unfollow).toHaveBeenCalledWith('guild-1', 3);
    expect(firstReply(editReply)).toContain('#3');
  });

  it('[SUCCESS] follows a YouTube channel in this channel', async () => {
    vi.mocked(subscribeYoutube).mockResolvedValue({ feed: feed() });
    const { interaction, editReply } = fakeSlash({
      subcommand: 'youtube',
      strings: { who: '@ana' },
      permissions: MANAGE,
    });

    await notify.execute(interaction);

    expect(subscribeYoutube).toHaveBeenCalledWith({
      guildId: 'guild-1',
      channelId: 'chan-1',
      input: '@ana',
    });
    expect(firstReply(editReply)).toContain('videos nuevos de **Ana TV**');
  });

  it('[SUCCESS] follows a Twitch streamer in the channel that was chosen', async () => {
    vi.mocked(subscribeTwitch).mockResolvedValue({
      feed: feed({ kind: 'twitch', label: 'Ana', channelId: 'chan-9' }),
    });
    const { interaction, editReply } = fakeSlash({
      subcommand: 'twitch',
      strings: { who: 'ana' },
      channels: { channel: { id: 'chan-9' } },
      permissions: MANAGE,
    });

    await notify.execute(interaction);

    expect(subscribeTwitch).toHaveBeenCalledWith({
      guildId: 'guild-1',
      channelId: 'chan-9',
      input: 'ana',
    });
    expect(firstReply(editReply)).toContain('**Ana** esté en vivo');
  });
});
