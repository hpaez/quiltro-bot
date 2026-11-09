import { describe, expect, it } from 'vitest';
import {
  buildCaseEmbed,
  buildHistoryEmbed,
} from '../../../../service/commands/embeds/moderation';
import type { ModCase } from '../../../../service/database/types/moderation-store.types';

const entry = (overrides: Partial<ModCase> = {}): ModCase => ({
  id: 7,
  guildId: 'guild-1',
  userId: 'member-1',
  moderatorId: 'mod-1',
  action: 'ban',
  reason: 'raid',
  createdAt: '2026-11-09T12:00:00.000Z',
  ...overrides,
});

describe('buildCaseEmbed', () => {
  it('[SUCCESS] tells the case with who, whom and why', () => {
    const embed = buildCaseEmbed(entry()).toJSON();

    expect(embed.title).toBe('🔨 Baneo · caso #7');
    expect(embed.fields?.map(field => field.value)).toEqual([
      '<@member-1> (member-1)',
      '<@mod-1>',
      'raid',
    ]);
    expect(embed.timestamp).toBe('2026-11-09T12:00:00.000Z');
  });

  it('[SUCCESS] says there is no reason and keeps an action with no name', () => {
    const embed = buildCaseEmbed(
      entry({ reason: null, action: 'mystery' }),
    ).toJSON();

    expect(embed.title).toContain('mystery');
    expect(embed.fields?.[2]?.value).toBe('Sin razón');
  });
});

describe('buildHistoryEmbed', () => {
  it('[SUCCESS] says the member has no cases', () => {
    const embed = buildHistoryEmbed([], 0, 0, 'member-1').toJSON();

    expect(embed.description).toContain('no tiene casos');
    expect(embed.footer).toBeUndefined();
  });

  it('[SUCCESS] lists the cases with the count of warnings', () => {
    const embed = buildHistoryEmbed(
      [entry({ action: 'warn' }), entry({ id: 6, reason: null })],
      2,
      1,
      'member-1',
    ).toJSON();

    expect(embed.description).toContain('2 casos, 1 advertencias');
    expect(embed.description).toContain('**#7** ⚠️ Advertencia — raid');
    expect(embed.description).toContain('**#6** 🔨 Baneo — Sin razón');
  });

  it('[SUCCESS] says only the last cases are shown when there are more', () => {
    const embed = buildHistoryEmbed([entry()], 25, 3, 'member-1').toJSON();

    expect(embed.footer?.text).toContain('10');
  });
});
