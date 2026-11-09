import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  attachEventMessage,
  cancelServerEvent,
  createServerEvent,
  listUpcomingEvents,
  requireEvent,
  summarize,
} from '../../../service/business-logic/server-events';
import type { EventSummary } from '../../../service/business-logic/types/community.types';
import * as eventCommand from '../../../service/commands/event';
import { UserError } from '../../../service/helper/errors';
import { logger } from '../../../service/helper/logger';
import { fakeSlash, firstReply } from '../../support/discord';

vi.mock('../../../service/business-logic/server-events', () => ({
  MAX_EVENT_CAPACITY: 1000,
  MAX_EVENT_DESCRIPTION: 500,
  MAX_EVENT_TITLE: 100,
  attachEventMessage: vi.fn(),
  cancelServerEvent: vi.fn(),
  createServerEvent: vi.fn(),
  listUpcomingEvents: vi.fn(),
  requireEvent: vi.fn(),
  summarize: vi.fn(),
}));
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const stored = {
  id: 7,
  guildId: 'guild-1',
  channelId: 'chan-1',
  messageId: 'msg-1',
  title: 'Noche de juegos',
  description: null,
  startsAt: Date.UTC(2026, 11, 25, 12),
  capacity: null,
  creatorId: 'user-1',
  reminded: false,
  cancelled: false,
};
const summary: EventSummary = { event: stored, yes: ['u2'], maybe: [], no: [] };

beforeEach(() => {
  vi.mocked(summarize).mockReturnValue(summary);
  vi.mocked(requireEvent).mockReturnValue(stored);
});

describe('/event create', () => {
  const create = () =>
    fakeSlash({
      subcommand: 'create',
      strings: {
        title: 'Noche de juegos',
        when: '25-12-2026 21:30',
        description: 'Trae snacks',
      },
      integers: { capacity: 8 },
    });

  it('[ERROR] lets the error of an invalid event go through', async () => {
    vi.mocked(createServerEvent).mockImplementationOnce(() => {
      throw new UserError('fecha mala');
    });
    const { interaction, editReply } = create();

    await expect(eventCommand.execute(interaction)).rejects.toThrow(
      'fecha mala',
    );
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] posts the event and remembers its message', async () => {
    vi.mocked(createServerEvent).mockReturnValue(summary);
    const { interaction, editReply } = create();

    await eventCommand.execute(interaction);

    expect(createServerEvent).toHaveBeenCalledWith(
      {
        guildId: 'guild-1',
        channelId: 'chan-1',
        creatorId: 'user-1',
        title: 'Noche de juegos',
        when: '25-12-2026 21:30',
        description: 'Trae snacks',
        capacity: 8,
      },
      expect.any(Number),
    );
    expect(JSON.stringify(firstReply(editReply))).toContain('rsvp:7:yes');
    expect(attachEventMessage).toHaveBeenCalledWith(7, 'reply-1');
  });
});

describe('/event list', () => {
  it('[SUCCESS] lists the events that are coming', async () => {
    vi.mocked(listUpcomingEvents).mockReturnValue([summary]);
    const { interaction, editReply } = fakeSlash({ subcommand: 'list' });

    await eventCommand.execute(interaction);

    expect(listUpcomingEvents).toHaveBeenCalledWith(
      'guild-1',
      expect.any(Number),
    );
    expect(JSON.stringify(firstReply(editReply))).toContain('Noche de juegos');
  });

  it('[SUCCESS] says when there are none', async () => {
    vi.mocked(listUpcomingEvents).mockReturnValue([]);
    const { interaction, editReply } = fakeSlash({ subcommand: 'list' });

    await eventCommand.execute(interaction);

    expect(JSON.stringify(firstReply(editReply))).toContain('No hay eventos');
  });
});

describe('/event cancel', () => {
  const cancel = (client: Record<string, unknown> = {}) =>
    fakeSlash({ subcommand: 'cancel', integers: { id: 7 }, client });

  const clientWith = (message: unknown) => ({
    channels: {
      fetch: vi.fn(() =>
        Promise.resolve({
          isTextBased: () => true,
          messages: { fetch: vi.fn(() => message) },
        }),
      ),
    },
  });

  it('[ERROR] lets the error of an event that cannot be cancelled go through', async () => {
    vi.mocked(cancelServerEvent).mockImplementationOnce(() => {
      throw new UserError('no es tuyo');
    });
    const { interaction } = cancel();

    await expect(eventCommand.execute(interaction)).rejects.toThrow(
      'no es tuyo',
    );
  });

  it('[SUCCESS] cancels it and redraws its message without buttons to answer', async () => {
    vi.mocked(cancelServerEvent).mockReturnValue({
      ...stored,
      cancelled: true,
    });
    const edit = vi.fn(() => Promise.resolve());
    const { interaction, editReply } = cancel(
      clientWith(Promise.resolve({ edit })),
    );

    await eventCommand.execute(interaction);

    expect(cancelServerEvent).toHaveBeenCalledWith(7, 'user-1', false);
    expect(edit).toHaveBeenCalledOnce();
    expect(firstReply(editReply)).toContain('Noche de juegos');
  });

  it('[SUCCESS] cancels it even when its message is gone', async () => {
    vi.mocked(cancelServerEvent).mockReturnValue({
      ...stored,
      cancelled: true,
    });
    const { interaction, editReply } = cancel(
      clientWith(Promise.reject(new Error('Unknown Message'))),
    );

    await eventCommand.execute(interaction);

    expect(logger.warn).toHaveBeenCalled();
    expect(firstReply(editReply)).toContain('Cancelé');
  });

  it('[SUCCESS] does not look for a message that was never saved', async () => {
    vi.mocked(cancelServerEvent).mockReturnValue({
      ...stored,
      messageId: null,
      cancelled: true,
    });
    const client = clientWith(Promise.resolve({}));
    const { interaction } = cancel(client);

    await eventCommand.execute(interaction);

    expect(client.channels.fetch).not.toHaveBeenCalled();
  });

  it('[SUCCESS] does not touch a channel where nothing can be written', async () => {
    vi.mocked(cancelServerEvent).mockReturnValue({
      ...stored,
      cancelled: true,
    });
    const client = { channels: { fetch: vi.fn(() => Promise.resolve(null)) } };
    const { interaction, editReply } = cancel(client);

    await eventCommand.execute(interaction);

    expect(firstReply(editReply)).toContain('Cancelé');
    expect(logger.warn).not.toHaveBeenCalled();
  });
});
