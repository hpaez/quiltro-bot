import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  closeTicketOf,
  dropMissingTicket,
  findOpenTicket,
  getTicketSettings,
  recordTicket,
  saveTicketSettings,
  ticketChannelName,
} from '../../../service/business-logic/tickets';
import { NotFoundError, UserError } from '../../../service/helper/errors';
import { closeMemoryStores, useMemoryStores } from '../../support/database';

vi.mock('../../../service/database', () =>
  import('../../support/database.js').then(module => module.databaseMock()),
);

const GUILD = 'guild-1';

beforeEach(() => {
  useMemoryStores();
});

afterEach(() => {
  closeMemoryStores();
});

describe('closeTicketOf', () => {
  it('[ERROR] says a channel that is not a ticket is not one', () => {
    expect(() =>
      closeTicketOf('chan-x', { userId: 'ana', isStaff: true }),
    ).toThrow(NotFoundError);
  });

  it('[ERROR] says a closed ticket is not open', () => {
    recordTicket(GUILD, 'chan-1', 'ana');
    closeTicketOf('chan-1', { userId: 'ana', isStaff: false });

    expect(() =>
      closeTicketOf('chan-1', { userId: 'ana', isStaff: false }),
    ).toThrow(NotFoundError);
  });

  it('[ERROR] does not let a stranger close it', () => {
    recordTicket(GUILD, 'chan-1', 'ana');

    expect(() =>
      closeTicketOf('chan-1', { userId: 'bob', isStaff: false }),
    ).toThrow(UserError);
    expect(findOpenTicket(GUILD, 'ana')).toBeDefined();
  });

  it('[SUCCESS] lets who opened it close it', () => {
    recordTicket(GUILD, 'chan-1', 'ana');

    expect(
      closeTicketOf('chan-1', { userId: 'ana', isStaff: false }),
    ).toMatchObject({
      channelId: 'chan-1',
    });
    expect(findOpenTicket(GUILD, 'ana')).toBeUndefined();
  });

  it('[SUCCESS] lets the staff close it', () => {
    recordTicket(GUILD, 'chan-1', 'ana');

    closeTicketOf('chan-1', { userId: 'bob', isStaff: true });

    expect(findOpenTicket(GUILD, 'ana')).toBeUndefined();
  });
});

describe('tickets of a member', () => {
  it('[SUCCESS] finds the open ticket of a member', () => {
    expect(findOpenTicket(GUILD, 'ana')).toBeUndefined();

    recordTicket(GUILD, 'chan-1', 'ana');

    expect(findOpenTicket(GUILD, 'ana')?.channelId).toBe('chan-1');
  });

  it('[SUCCESS] forgets a ticket whose channel is gone', () => {
    recordTicket(GUILD, 'chan-1', 'ana');

    dropMissingTicket('chan-1');

    expect(findOpenTicket(GUILD, 'ana')).toBeUndefined();
  });
});

describe('ticket settings', () => {
  it('[SUCCESS] starts empty', () => {
    expect(getTicketSettings(GUILD)).toEqual({
      staffRoleId: undefined,
      categoryId: undefined,
    });
  });

  it('[SUCCESS] saves the staff role and the category, and can clear the category', () => {
    saveTicketSettings(GUILD, { staffRoleId: 'role-1', categoryId: 'cat-1' });
    expect(getTicketSettings(GUILD)).toEqual({
      staffRoleId: 'role-1',
      categoryId: 'cat-1',
    });

    saveTicketSettings(GUILD, { staffRoleId: 'role-2', categoryId: null });
    expect(getTicketSettings(GUILD)).toEqual({
      staffRoleId: 'role-2',
      categoryId: undefined,
    });
  });

  it('[SUCCESS] keeps the category when none is given', () => {
    saveTicketSettings(GUILD, { staffRoleId: 'role-1', categoryId: 'cat-1' });

    saveTicketSettings(GUILD, { staffRoleId: 'role-2' });

    expect(getTicketSettings(GUILD).categoryId).toBe('cat-1');
  });
});

describe('ticketChannelName', () => {
  it.each([
    ['Ana', 'ticket-ana'],
    ['José María', 'ticket-jose-maria'],
    ['__x__', 'ticket-x'],
    ['😀😀', 'ticket-usuario'],
  ])('[SUCCESS] names the channel of %s as %s', (name, expected) => {
    expect(ticketChannelName(name)).toBe(expected);
  });

  it('[SUCCESS] keeps the name inside what Discord accepts', () => {
    expect(ticketChannelName('a'.repeat(200))).toHaveLength(90);
  });
});
