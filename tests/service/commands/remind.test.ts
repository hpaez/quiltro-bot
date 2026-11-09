import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cancelReminder,
  createReminder,
  listReminders,
} from '../../../service/business-logic/reminders';
import * as remind from '../../../service/commands/remind';
import { NotFoundError } from '../../../service/helper/errors';
import { fakeSlash, firstReply } from '../../support/discord';

vi.mock('../../../service/business-logic/reminders', () => ({
  MAX_REMINDER_TEXT: 300,
  createReminder: vi.fn(),
  listReminders: vi.fn(),
  cancelReminder: vi.fn(),
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('/remind', () => {
  it('[ERROR] lets the error of an invalid reminder go through', async () => {
    vi.mocked(createReminder).mockImplementationOnce(() => {
      throw new NotFoundError('nope');
    });
    const { interaction, editReply } = fakeSlash({
      subcommand: 'set',
      strings: { time: 'soon', text: 'algo' },
    });

    await expect(remind.execute(interaction)).rejects.toThrow('nope');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[ERROR] lets the error of a reminder that does not exist go through', async () => {
    vi.mocked(cancelReminder).mockImplementationOnce(() => {
      throw new NotFoundError('no está');
    });
    const { interaction } = fakeSlash({
      subcommand: 'cancel',
      integers: { id: 5 },
    });

    await expect(remind.execute(interaction)).rejects.toThrow('no está');
  });

  it('[SUCCESS] creates the reminder where it was asked', async () => {
    vi.mocked(createReminder).mockReturnValue({ id: 4, dueAt: 1_600_000 });
    const { interaction, editReply } = fakeSlash({
      subcommand: 'set',
      strings: { time: '10m', text: 'sacar la basura' },
    });

    await remind.execute(interaction);

    expect(createReminder).toHaveBeenCalledWith({
      userId: 'user-1',
      channelId: 'chan-1',
      span: '10m',
      text: 'sacar la basura',
      now: 1_000_000,
    });
    expect(firstReply(editReply)).toContain('#4');
  });

  it('[SUCCESS] lists the reminders of the user', async () => {
    vi.mocked(listReminders).mockReturnValue([
      {
        id: 2,
        userId: 'user-1',
        channelId: null,
        text: 'llamar',
        dueAt: 2_000_000,
      },
    ]);
    const { interaction, editReply } = fakeSlash({ subcommand: 'list' });

    await remind.execute(interaction);

    expect(listReminders).toHaveBeenCalledWith('user-1');
    expect(JSON.stringify(firstReply(editReply))).toContain('llamar');
  });

  it('[SUCCESS] says when there are no reminders', async () => {
    vi.mocked(listReminders).mockReturnValue([]);
    const { interaction, editReply } = fakeSlash({ subcommand: 'list' });

    await remind.execute(interaction);

    expect(JSON.stringify(firstReply(editReply))).toContain(
      'No tienes recordatorios',
    );
  });

  it('[SUCCESS] cancels a reminder', async () => {
    const { interaction, editReply } = fakeSlash({
      subcommand: 'cancel',
      integers: { id: 5 },
    });

    await remind.execute(interaction);

    expect(cancelReminder).toHaveBeenCalledWith('user-1', 5);
    expect(firstReply(editReply)).toContain('#5');
  });
});
