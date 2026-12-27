import { Collection, Events } from 'discord.js';
import type { VoiceState } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import { watchVoiceChannel } from '../../../service/business-logic/music';
import { removeSkipVote } from '../../../service/business-logic/music-access';
import { event } from '../../../service/events/voice-state-update';

vi.mock('../../../service/business-logic/music');
vi.mock('../../../service/business-logic/music-access');

const member = (bot: boolean) => ({ user: { bot } });

/** A voice channel with the given members: `true` for a bot, `false` for a person. */
const voiceChannel = (...members: boolean[]) => ({
  isVoiceBased: () => true,
  members: new Collection(members.map((bot, i) => [String(i), member(bot)])),
});

/** What a voice state looks like to the event: the channel it is in and the server it belongs to. */
const stateIn = (channelId: string | null, channels: Record<string, unknown>) =>
  ({
    id: 'user-1',
    channelId,
    guild: {
      id: 'guild-1',
      channels: { cache: new Map(Object.entries(channels)) },
    },
  }) as unknown as VoiceState;

describe('voiceStateUpdate', () => {
  it('[ERROR] ignores a user who was in no channel and is in no channel', () => {
    event.execute(stateIn(null, {}), stateIn(null, {}));

    expect(watchVoiceChannel).not.toHaveBeenCalled();
  });

  it('[ERROR] ignores channels that the bot does not know', () => {
    event.execute(stateIn('gone', {}), stateIn('gone', {}));

    expect(watchVoiceChannel).not.toHaveBeenCalled();
  });

  it('[ERROR] ignores channels that are not for voice', () => {
    const text = { isVoiceBased: () => false };

    event.execute(stateIn('text', { text }), stateIn('text', { text }));

    expect(watchVoiceChannel).not.toHaveBeenCalled();
  });

  it('[SUCCESS] listens to the Discord event of voice states', () => {
    expect(event.name).toBe(Events.VoiceStateUpdate);
  });

  it('[SUCCESS] removes a vote when someone leaves or moves channels', () => {
    event.execute(stateIn('a', {}), stateIn('b', {}));

    expect(removeSkipVote).toHaveBeenCalledWith('guild-1', 'user-1');
  });

  it('[SUCCESS] keeps votes when someone stays in the same channel', () => {
    event.execute(stateIn('a', {}), stateIn('a', {}));

    expect(removeSkipVote).not.toHaveBeenCalled();
  });

  it('[SUCCESS] counts only the people in the channel, not the bots', () => {
    const channels = { a: voiceChannel(false, true, false, true) };

    event.execute(stateIn('a', channels), stateIn('a', channels));

    expect(watchVoiceChannel).toHaveBeenCalledTimes(1);
    expect(watchVoiceChannel).toHaveBeenCalledWith('guild-1', 'a', 2);
  });

  it('[SUCCESS] checks both channels when someone moves from one to another', () => {
    const channels = { a: voiceChannel(true), b: voiceChannel(false) };

    event.execute(stateIn('a', channels), stateIn('b', channels));

    expect(watchVoiceChannel).toHaveBeenCalledWith('guild-1', 'a', 0);
    expect(watchVoiceChannel).toHaveBeenCalledWith('guild-1', 'b', 1);
  });

  it('[SUCCESS] checks the channel somebody joins from no channel', () => {
    const channels = { a: voiceChannel(false) };

    event.execute(stateIn(null, channels), stateIn('a', channels));

    expect(watchVoiceChannel).toHaveBeenCalledTimes(1);
    expect(watchVoiceChannel).toHaveBeenCalledWith('guild-1', 'a', 1);
  });
});
