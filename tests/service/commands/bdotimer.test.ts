import { PermissionFlagsBits } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import {
  disableBossAlerts,
  enableBossAlerts,
  getBossSchedule,
  nextSpawns,
} from '../../../service/business-logic/bdo-boss';
import * as bdotimer from '../../../service/commands/bdotimer';
import { fakeSlash, firstReply } from '../../support/discord';

vi.mock('../../../service/business-logic/bdo-boss', () => ({
  BOSS_MINUTES_RANGE: { min: 1, max: 120 },
  disableBossAlerts: vi.fn(),
  enableBossAlerts: vi.fn(),
  getBossSchedule: vi.fn(),
  nextSpawns: vi.fn(),
}));

const MANAGE = [PermissionFlagsBits.ManageGuild];
const schedule = { timeZone: 'UTC', spawns: [] };

describe('/bdotimer', () => {
  it('[ERROR] explains how to set up the schedule when there is none', async () => {
    vi.mocked(getBossSchedule).mockReturnValue(undefined);
    const { interaction, editReply } = fakeSlash({ subcommand: 'next' });

    await expect(bdotimer.execute(interaction)).rejects.toThrow(
      /BDO_BOSS_SCHEDULE_FILE/,
    );
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[ERROR] is only for who manages the server when it subscribes', async () => {
    vi.mocked(getBossSchedule).mockReturnValue(schedule);
    const { interaction } = fakeSlash({ subcommand: 'subscribe' });

    await expect(bdotimer.execute(interaction)).rejects.toThrow(
      /Administrar servidor/,
    );
    expect(enableBossAlerts).not.toHaveBeenCalled();
  });

  it('[ERROR] is only for who manages the server when it unsubscribes', async () => {
    const { interaction } = fakeSlash({ subcommand: 'unsubscribe' });

    await expect(bdotimer.execute(interaction)).rejects.toThrow(
      /Administrar servidor/,
    );
    expect(disableBossAlerts).not.toHaveBeenCalled();
  });

  it('[SUCCESS] shows the next bosses to anyone', async () => {
    vi.mocked(getBossSchedule).mockReturnValue(schedule);
    vi.mocked(nextSpawns).mockReturnValue([{ at: 1000, bosses: ['A'] }]);
    const { interaction, editReply } = fakeSlash({
      subcommand: 'next',
      guildId: null,
    });

    await bdotimer.execute(interaction);

    expect(nextSpawns).toHaveBeenCalledWith(expect.any(Number), schedule, 5);
    expect(firstReply(editReply)).toMatchObject({
      embeds: [expect.anything()],
    });
  });

  it('[SUCCESS] subscribes with the defaults in this channel', async () => {
    vi.mocked(getBossSchedule).mockReturnValue(schedule);
    vi.mocked(enableBossAlerts).mockReturnValue({
      channelId: 'chan-1',
      roleId: undefined,
      minutes: 15,
    });
    const { interaction, editReply } = fakeSlash({
      subcommand: 'subscribe',
      permissions: MANAGE,
    });

    await bdotimer.execute(interaction);

    expect(enableBossAlerts).toHaveBeenCalledWith('guild-1', {
      channelId: 'chan-1',
      roleId: undefined,
      minutes: null,
    });
    expect(firstReply(editReply)).toContain('15 minutos');
  });

  it('[SUCCESS] subscribes with the channel, role and minutes that were chosen', async () => {
    vi.mocked(getBossSchedule).mockReturnValue(schedule);
    vi.mocked(enableBossAlerts).mockReturnValue({
      channelId: 'chan-9',
      roleId: 'role-1',
      minutes: 30,
    });
    const { interaction, editReply } = fakeSlash({
      subcommand: 'subscribe',
      permissions: MANAGE,
      channels: { channel: { id: 'chan-9' } },
      roles: { role: { id: 'role-1' } },
      integers: { minutes: 30 },
    });

    await bdotimer.execute(interaction);

    expect(enableBossAlerts).toHaveBeenCalledWith('guild-1', {
      channelId: 'chan-9',
      roleId: 'role-1',
      minutes: 30,
    });
    expect(firstReply(editReply)).toContain('<#chan-9> 30 minutos');
  });

  it('[SUCCESS] unsubscribes even when the schedule is not loaded', async () => {
    vi.mocked(getBossSchedule).mockReturnValue(undefined);
    const { interaction, editReply } = fakeSlash({
      subcommand: 'unsubscribe',
      permissions: MANAGE,
    });

    await bdotimer.execute(interaction);

    expect(disableBossAlerts).toHaveBeenCalledWith('guild-1');
    expect(editReply).toHaveBeenCalledOnce();
  });
});
