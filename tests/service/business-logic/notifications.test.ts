import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  listFollowed,
  MAX_FEEDS,
  pollFreeGames,
  subscribeFreeGames,
  unfollow,
} from '../../../service/business-logic/notifications';
import {
  NotFoundError,
  UpstreamError,
  UserError,
} from '../../../service/helper/errors';
import { getEpicFreeGames } from '../../../service/integrations/epicgames';
import type { EpicGame } from '../../../service/integrations/types/epicgames.types';
import { closeMemoryStores, useMemoryStores } from '../../support/database';
import { FeedKind } from '../../../service/database/types/feeds-store.types';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);
vi.mock('../../../service/integrations/epicgames');
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const GUILD = 'guild-1';
const DAY = 24 * 60 * 60_000;

let stores: ReturnType<typeof useMemoryStores>;

beforeEach(() => {
  stores = useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

const game = (id: string, startsAt = 1000): EpicGame => ({
  id,
  title: `Game ${id}`,
  seller: undefined,
  url: undefined,
  imageUrl: undefined,
  startsAt,
  endsAt: startsAt + DAY,
  normalPrice: undefined,
});

const follow = (kind: FeedKind, target: string, guildId = GUILD): number => {
  const id = stores.feeds.addFeed({
    guildId,
    channelId: 'chan-1',
    kind,
    target,
    label: target,
  });
  if (id === undefined) {
    throw new Error('could not follow');
  }
  return id;
};

const stateOf = (id: number): string | null | undefined =>
  Object.values(FeedKind)
    .flatMap(kind => stores.feeds.feedsOfKind(kind))
    .find(feed => feed.id === id)?.state;

useLanguage(Language.SpanishLatam);

describe('subscribeFreeGames', () => {
  const request = { guildId: GUILD, channelId: 'chan-1' };

  it('[ERROR] refuses the free games when the server already follows them', async () => {
    vi.mocked(getEpicFreeGames).mockResolvedValue({ now: [], upcoming: [] });
    await subscribeFreeGames(request);

    await expect(subscribeFreeGames(request)).rejects.toThrow('ya sigue');
  });

  it('[ERROR] refuses more than the limit of the server', async () => {
    vi.mocked(getEpicFreeGames).mockResolvedValue({ now: [], upcoming: [] });
    for (let i = 0; i < MAX_FEEDS; i++) {
      follow(FeedKind.Youtube, `UC-${i}`);
    }

    await expect(subscribeFreeGames(request)).rejects.toBeInstanceOf(UserError);
  });

  it('[ERROR] does not follow when Epic fails', async () => {
    vi.mocked(getEpicFreeGames).mockRejectedValue(new UpstreamError('x'));

    await expect(subscribeFreeGames(request)).rejects.toBeInstanceOf(
      UpstreamError,
    );
    expect(listFollowed(GUILD)).toEqual([]);
  });

  it('[SUCCESS] follows Epic and gives back what is free now without announcing it', async () => {
    vi.mocked(getEpicFreeGames).mockResolvedValue({
      now: [game('g1')],
      upcoming: [],
    });

    const { feed, currentGames } = await subscribeFreeGames(request);

    expect(currentGames).toEqual([game('g1')]);
    expect(stateOf(feed.id)).toBe('seeded');
    expect(stores.feeds.markSeen(feed.id, 'g1:1000')).toBe(false);
  });
});

describe('unfollow', () => {
  it('[ERROR] says the server does not follow that', () => {
    const id = follow(FeedKind.Youtube, 'UC1', 'guild-2');

    expect(() => unfollow(GUILD, id)).toThrow(NotFoundError);
  });

  it('[SUCCESS] stops following', () => {
    const id = follow(FeedKind.Youtube, 'UC1');

    unfollow(GUILD, id);

    expect(listFollowed(GUILD)).toEqual([]);
  });
});

describe('pollFreeGames', () => {
  it('[ERROR] announces nothing when Epic fails', async () => {
    follow(FeedKind.FreeGames, 'epic');
    vi.mocked(getEpicFreeGames).mockRejectedValue(new UpstreamError('x'));

    await expect(pollFreeGames()).resolves.toEqual([]);
  });

  it('[SUCCESS] does not ask Epic when nobody follows', async () => {
    await expect(pollFreeGames()).resolves.toEqual([]);
    expect(getEpicFreeGames).not.toHaveBeenCalled();
  });

  it('[SUCCESS] marks what is free on the first look without announcing it', async () => {
    const id = follow(FeedKind.FreeGames, 'epic');
    vi.mocked(getEpicFreeGames).mockResolvedValue({
      now: [game('g1')],
      upcoming: [],
    });

    await expect(pollFreeGames()).resolves.toEqual([]);

    expect(stateOf(id)).toBe('seeded');
  });

  it('[SUCCESS] announces a new game once, and again if it returns in a new window', async () => {
    const id = follow(FeedKind.FreeGames, 'epic');
    stores.feeds.setState(id, 'seeded');
    vi.mocked(getEpicFreeGames).mockResolvedValue({
      now: [game('g1')],
      upcoming: [],
    });

    const first = await pollFreeGames();
    const second = await pollFreeGames();
    vi.mocked(getEpicFreeGames).mockResolvedValue({
      now: [game('g1', 5000)],
      upcoming: [],
    });
    const third = await pollFreeGames();

    expect(first).toHaveLength(1);
    expect(second).toEqual([]);
    expect(third).toHaveLength(1);
  });
});
