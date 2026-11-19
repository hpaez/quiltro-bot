import { Events } from 'discord.js';
import type { Guild } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import { forgetGuild } from '../../../service/business-logic/guild-data';
import { event } from '../../../service/events/guild-delete';

vi.mock('../../../service/business-logic/guild-data');

describe('guildDelete', () => {
  it('[SUCCESS] forgets the server that removed the bot', () => {
    event.execute({ id: 'guild-1' } as Guild);

    expect(event.name).toBe(Events.GuildDelete);
    expect(forgetGuild).toHaveBeenCalledWith('guild-1');
  });
});
