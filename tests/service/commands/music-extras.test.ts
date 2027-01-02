import type { Mock } from 'vitest';
import type * as MusicExtrasModule from '../../../service/business-logic/music-extras';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { updateMusicSettings } from '../../../service/business-logic/music-access';
import {
  getHistory,
  lyricsOf,
  previousMusic,
  seekMusic,
  setMusicFilter,
  setSponsorBlock,
} from '../../../service/business-logic/music-extras';
import {
  assertMayListen,
  skipMusic,
} from '../../../service/business-logic/music';
import * as music from '../../../service/commands/music';
import { UserError } from '../../../service/helper/errors';
import {
  fakeMusicInteraction,
  makeMusicTrack,
  repliedWith,
} from '../../support/music';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/business-logic/music');
vi.mock('../../../service/business-logic/music-access');
vi.mock(
  '../../../service/business-logic/music-extras',
  async importOriginal => ({
    ...(await importOriginal<typeof MusicExtrasModule>()),
    getHistory: vi.fn(),
    lyricsOf: vi.fn(),
    previousMusic: vi.fn(),
    seekMusic: vi.fn(),
    setMusicFilter: vi.fn(),
    setSponsorBlock: vi.fn(),
  }),
);
vi.mock('../../../service/commands/shared/music-panel', () => ({
  clearPanel: vi.fn(() => Promise.resolve()),
  refreshPanel: vi.fn(() => Promise.resolve()),
}));

beforeEach(() => {
  vi.resetAllMocks();
});

/** Runs `/music <name>` on a fake interaction. */
const run = (
  name: string,
  options: Parameters<typeof fakeMusicInteraction>[0] = {},
) => {
  const fake = fakeMusicInteraction(options);
  (
    fake.interaction.options as unknown as { getSubcommand: Mock }
  ).getSubcommand.mockReturnValue(name);

  return {
    ...fake,
    done: () => music.execute(fake.interaction),
  };
};

useLanguage(Language.Spanish);

describe('/music skip with votes', () => {
  it('[SUCCESS] says how many votes there are while the song keeps playing', async () => {
    vi.mocked(skipMusic).mockResolvedValue({
      skipped: makeMusicTrack({ title: 'Song' }),
      next: undefined,
      vote: { votes: 1, needed: 3 },
    });
    const { done, editReply } = run('skip');

    await done();

    expect(repliedWith(editReply)).toContain('1/3');
  });
});

describe('/music seek', () => {
  it('[ERROR] does not understand a moment that is not a time', async () => {
    const { done } = run('seek', { strings: { time: 'later' } });

    await expect(done()).rejects.toThrow(/No entendí/);
    expect(seekMusic).not.toHaveBeenCalled();
  });

  it('[SUCCESS] goes to the moment', async () => {
    vi.mocked(seekMusic).mockResolvedValue({
      track: makeMusicTrack({ title: 'Song' }),
      positionMs: 90_000,
    });
    const { done, editReply } = run('seek', { strings: { time: '1:30' } });

    await done();

    expect(seekMusic).toHaveBeenCalledWith(expect.anything(), 90_000);
    expect(repliedWith(editReply)).toContain('1:30');
  });
});

describe('/music previous', () => {
  it('[SUCCESS] goes back and says to which song', async () => {
    vi.mocked(previousMusic).mockResolvedValue(
      makeMusicTrack({ title: 'Old one' }),
    );
    const { done, editReply } = run('previous');

    await done();

    expect(repliedWith(editReply)).toContain('Old one');
  });
});

describe('/music history', () => {
  it('[ERROR] shows nothing without access to the channel', async () => {
    vi.mocked(assertMayListen).mockImplementation(() => {
      throw new UserError('sin acceso');
    });
    const { done } = run('history');

    await expect(done()).rejects.toThrow('sin acceso');
    expect(getHistory).not.toHaveBeenCalled();
  });

  it('[SUCCESS] shows the songs of the server', async () => {
    vi.mocked(getHistory).mockReturnValue([]);
    const { done, editReply } = run('history');

    await done();

    expect(getHistory).toHaveBeenCalledWith('guild-1');
    expect(repliedWith(editReply)).toHaveProperty('embeds');
  });
});

describe('/music lyrics', () => {
  const lyrics = { title: 'T', artist: 'A', lyrics: 'la', instrumental: false };

  it('[ERROR] does not tell the song that plays without access', async () => {
    vi.mocked(assertMayListen).mockImplementation(() => {
      throw new UserError('sin acceso');
    });
    const { done } = run('lyrics');

    await expect(done()).rejects.toThrow('sin acceso');
    expect(lyricsOf).not.toHaveBeenCalled();
  });

  it('[SUCCESS] looks for the song that plays when no text is given', async () => {
    vi.mocked(lyricsOf).mockResolvedValue(lyrics);
    const { done } = run('lyrics');

    await done();

    expect(lyricsOf).toHaveBeenCalledWith(expect.anything(), undefined);
  });

  it('[SUCCESS] looks for what the user wrote', async () => {
    vi.mocked(lyricsOf).mockResolvedValue(lyrics);
    const { done } = run('lyrics', { strings: { song: 'my song' } });

    await done();

    expect(lyricsOf).toHaveBeenCalledWith(expect.anything(), 'my song');
  });
});

describe('/music filter', () => {
  it('[SUCCESS] applies an effect and names it', async () => {
    const { done, editReply } = run('filter', {
      strings: { effect: 'nightcore' },
    });

    await done();

    expect(setMusicFilter).toHaveBeenCalledWith(expect.anything(), 'nightcore');
    expect(repliedWith(editReply)).toContain('Nightcore');
  });

  it('[SUCCESS] says when the filter is removed', async () => {
    const { done, editReply } = run('filter', { strings: { effect: 'off' } });

    await done();

    expect(repliedWith(editReply)).toContain('Quité');
  });
});

describe('/music setup', () => {
  const settings = { djRoleId: 'role-1', voteSkip: true, sponsorBlock: false };

  it('[ERROR] is only for who manages the server', async () => {
    const { done } = run('setup', { canManage: false });

    await expect(done()).rejects.toThrow(UserError);
    expect(updateMusicSettings).not.toHaveBeenCalled();
  });

  it('[SUCCESS] sets the DJ role and the votes, and shows the result', async () => {
    vi.mocked(updateMusicSettings).mockReturnValue(settings);
    const { done, editReply } = run('setup', {
      canManage: true,
      roles: { 'dj-role': { id: 'role-1' } },
      booleans: { 'vote-skip': true },
    });

    await done();

    expect(updateMusicSettings).toHaveBeenCalledWith('guild-1', {
      djRoleId: 'role-1',
      voteSkip: true,
    });
    expect(setSponsorBlock).not.toHaveBeenCalled();
    expect(repliedWith(editReply)).toContain('<@&role-1>');
  });

  it('[SUCCESS] removes the DJ role and turns SponsorBlock on', async () => {
    vi.mocked(updateMusicSettings).mockReturnValue({
      djRoleId: undefined,
      voteSkip: false,
      sponsorBlock: true,
    });
    const { done, editReply } = run('setup', {
      canManage: true,
      booleans: { 'clear-dj': true, 'sponsorblock': true },
    });

    await done();

    expect(updateMusicSettings).toHaveBeenCalledWith('guild-1', {
      djRoleId: null,
      voteSkip: undefined,
    });
    expect(setSponsorBlock).toHaveBeenCalledWith(expect.anything(), true);
    expect(repliedWith(editReply)).toContain('todos controlan');
  });

  it('[SUCCESS] leaves the DJ role as it is when no role is given', async () => {
    vi.mocked(updateMusicSettings).mockReturnValue(settings);
    const { done } = run('setup', {
      canManage: true,
      booleans: { 'vote-skip': false },
    });

    await done();

    expect(updateMusicSettings).toHaveBeenCalledWith('guild-1', {
      djRoleId: undefined,
      voteSkip: false,
    });
  });
});
