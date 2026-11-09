import type { ButtonInteraction } from 'discord.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { answerEvent } from '../../../../service/business-logic/server-events';
import { handleButton } from '../../../../service/commands/shared/buttons';
import { handleEventButton } from '../../../../service/commands/shared/event-buttons';
import { handleMusicButton } from '../../../../service/commands/shared/music-buttons';
import { handleRoleButton } from '../../../../service/commands/shared/role-buttons';
import { handleTicketButton } from '../../../../service/commands/shared/ticket-buttons';
import { replyToButtonError } from '../../../../service/commands/shared/button-error';
import { UserError } from '../../../../service/helper/errors';
import { logger } from '../../../../service/helper/logger';
import { fakeRole } from '../../../support/discord';

vi.mock('../../../../service/business-logic/server-events');
vi.mock('../../../../service/commands/shared/music-buttons', () => ({
  handleMusicButton: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../../../service/commands/shared/ticket-buttons', () => ({
  handleTicketButton: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

/** A button pressed by `user-1` in `guild-1`. */
function press(customId: string, guild: Record<string, unknown> | null = {}) {
  const reply = vi.fn<(options?: unknown) => Promise<void>>(() =>
    Promise.resolve(),
  );
  const update = vi.fn<(options?: unknown) => Promise<void>>(() =>
    Promise.resolve(),
  );
  const interaction = {
    customId,
    guildId: guild ? 'guild-1' : null,
    guild: guild && {
      id: 'guild-1',
      roles: { cache: new Map() },
      members: { me: { roles: { highest: { position: 10 } } }, fetch: vi.fn() },
      ...guild,
    },
    user: { id: 'user-1' },
    reply,
    update,
  };

  return {
    interaction: interaction as unknown as ButtonInteraction,
    reply,
    update,
  };
}

const FLAGS = expect.any(Number) as unknown;

describe('handleButton', () => {
  it('[ERROR] ignores a button that nobody knows', async () => {
    const { interaction, reply } = press('other:1');

    await handleButton(interaction);

    expect(handleMusicButton).not.toHaveBeenCalled();
    expect(reply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] sends each button to the one who made it', async () => {
    const music = press('music:pause');
    const rsvp = press('rsvp:1:yes');
    vi.mocked(answerEvent).mockImplementation(() => {
      throw new UserError('hecho');
    });

    await handleButton(music.interaction);
    await handleButton(rsvp.interaction);

    expect(handleMusicButton).toHaveBeenCalledWith(music.interaction);
    expect(rsvp.reply).toHaveBeenCalledWith({ content: 'hecho', flags: FLAGS });
  });

  it('[SUCCESS] sends the buttons of the tickets to the tickets', async () => {
    const open = press('ticket:open');

    await handleButton(open.interaction);

    expect(handleTicketButton).toHaveBeenCalledWith(open.interaction);
  });
});

describe('replyToButtonError', () => {
  it('[ERROR] only logs it when the answer cannot be sent either', async () => {
    const { interaction, reply } = press('x');
    reply.mockRejectedValueOnce(new Error('expired'));

    await replyToButtonError(interaction, new UserError('hola'), 'nothing');

    expect(logger.error).toHaveBeenCalledWith(
      'Could not answer a button of nothing',
      expect.any(Error),
    );
  });

  it('[SUCCESS] hides the details of a bug from whoever pressed', async () => {
    const { interaction, reply } = press('x');

    await replyToButtonError(
      interaction,
      new Error('secret detail'),
      'nothing',
    );

    expect(logger.error).toHaveBeenCalledWith(
      'Button of nothing failed',
      expect.any(Error),
    );
    expect(JSON.stringify(reply.mock.calls)).not.toContain('secret detail');
  });

  it('[SUCCESS] shows the message of an error of the user', async () => {
    const { interaction, reply } = press('x');

    await replyToButtonError(
      interaction,
      new UserError('no se puede'),
      'nothing',
    );

    expect(reply).toHaveBeenCalledWith({
      content: 'no se puede',
      flags: FLAGS,
    });
    expect(logger.error).not.toHaveBeenCalled();
  });
});

describe('handleEventButton', () => {
  it('[ERROR] ignores a button that is not an answer', async () => {
    const { interaction, update, reply } = press('rsvp:abc');

    await handleEventButton(interaction);

    expect(update).not.toHaveBeenCalled();
    expect(reply).not.toHaveBeenCalled();
  });

  it('[ERROR] tells who pressed why the answer was refused', async () => {
    vi.mocked(answerEvent).mockImplementation(() => {
      throw new UserError('El evento está lleno');
    });
    const { interaction, reply, update } = press('rsvp:7:yes');

    await handleEventButton(interaction);

    expect(update).not.toHaveBeenCalled();
    expect(reply).toHaveBeenCalledWith({
      content: 'El evento está lleno',
      flags: FLAGS,
    });
  });

  it('[SUCCESS] records the answer and redraws the event', async () => {
    vi.mocked(answerEvent).mockReturnValue({
      event: {
        id: 7,
        guildId: 'g',
        channelId: 'c',
        messageId: null,
        title: 'Juegos',
        description: null,
        startsAt: 1,
        capacity: null,
        creatorId: 'u',
        reminded: false,
        cancelled: false,
      },
      yes: ['user-1'],
      maybe: [],
      no: [],
    });
    const { interaction, update } = press('rsvp:7:maybe');

    await handleEventButton(interaction);

    expect(answerEvent).toHaveBeenCalledWith(
      7,
      'user-1',
      'maybe',
      expect.any(Number),
    );
    expect(JSON.stringify(update.mock.calls)).toContain('Juegos');
  });
});

describe('handleRoleButton', () => {
  /** A member whose roles are those given. */
  const member = (has: boolean) => ({
    roles: {
      cache: { has: () => has },
      add: vi.fn(() => Promise.resolve()),
      remove: vi.fn(() => Promise.resolve()),
    },
  });
  const server = (role: unknown, who: unknown) => ({
    roles: { cache: new Map(role ? [['role-1', role]] : []) },
    members: {
      me: { roles: { highest: { position: 10 } } },
      fetch: vi.fn(() => Promise.resolve(who)),
    },
  });

  it('[ERROR] ignores a button that is not a role', async () => {
    const { interaction, reply } = press('role');

    await handleRoleButton(interaction);

    expect(reply).not.toHaveBeenCalled();
  });

  it('[ERROR] says the role is gone', async () => {
    const { interaction, reply } = press(
      'role:role-1',
      server(undefined, member(false)),
    );

    await handleRoleButton(interaction);

    expect(JSON.stringify(reply.mock.calls)).toContain('ya no existe');
  });

  it('[ERROR] refuses a role that became too powerful since the menu was made', async () => {
    const who = member(false);
    const risky = fakeRole({ permissions: { has: () => true } });
    const { interaction, reply } = press('role:role-1', server(risky, who));

    await handleRoleButton(interaction);

    expect(who.roles.add).not.toHaveBeenCalled();
    expect(JSON.stringify(reply.mock.calls)).toContain('permisos');
  });

  it('[ERROR] says it could not change the role when Discord refuses', async () => {
    const who = member(false);
    who.roles.add.mockRejectedValueOnce(new Error('Missing Permissions'));
    const { interaction, reply } = press(
      'role:role-1',
      server(fakeRole(), who),
    );

    await handleRoleButton(interaction);

    expect(logger.warn).toHaveBeenCalled();
    expect(JSON.stringify(reply.mock.calls)).toContain(
      'No pude cambiar tu rol',
    );
  });

  it('[ERROR] does not work in a private chat', async () => {
    const { interaction, reply } = press('role:role-1', null);

    await handleRoleButton(interaction);

    expect(JSON.stringify(reply.mock.calls)).toContain('dentro de un servidor');
  });

  it('[SUCCESS] gives the role to who does not have it', async () => {
    const who = member(false);
    const { interaction, reply } = press(
      'role:role-1',
      server(fakeRole(), who),
    );

    await handleRoleButton(interaction);

    expect(who.roles.add).toHaveBeenCalledWith('role-1');
    expect(JSON.stringify(reply.mock.calls)).toContain(
      'Te di el rol **Gamers**',
    );
  });

  it('[SUCCESS] takes the role from who has it', async () => {
    const who = member(true);
    const { interaction, reply } = press(
      'role:role-1',
      server(fakeRole(), who),
    );

    await handleRoleButton(interaction);

    expect(who.roles.remove).toHaveBeenCalledWith('role-1');
    expect(JSON.stringify(reply.mock.calls)).toContain(
      'Te quité el rol **Gamers**',
    );
  });
});

beforeEach(() => {
  vi.mocked(answerEvent).mockReset();
});
