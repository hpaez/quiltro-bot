import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UpstreamError } from '../../../service/helper/errors';
import { getTeleton } from '../../../service/business-logic/teleton';
import {
  getTeletonGoal,
  getTeletonTotal,
} from '../../../service/integrations/teleton';
import { Language, useLanguage } from '../../support/i18n';

vi.mock('../../../service/integrations/teleton');
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

beforeEach(() => {
  vi.mocked(getTeletonTotal).mockResolvedValue({
    amount: 21493010747,
    updatedAt: 1794150000000,
  });
  vi.mocked(getTeletonGoal).mockResolvedValue(44253268546);
});

useLanguage(Language.SpanishLatam);

describe('getTeleton', () => {
  it('[ERROR] lets a failure of the total go through', async () => {
    vi.mocked(getTeletonTotal).mockRejectedValue(new UpstreamError('down'));

    await expect(getTeleton()).rejects.toBeInstanceOf(UpstreamError);
  });

  it('[ERROR] lets an unexpected error of the goal go through', async () => {
    vi.mocked(getTeletonGoal).mockRejectedValue(new TypeError('bug'));

    await expect(getTeleton()).rejects.toBeInstanceOf(TypeError);
  });

  it('[SUCCESS] shows the total with the goal, the percentage, a bar and what remains', async () => {
    const result = await getTeleton();

    expect(result.amount).toBe('$21.493.010.747');
    expect(result.goal).toEqual({
      text: '$44.253.268.546',
      percent: 48,
      bar: '███████░░░░░░░░',
      remaining: '$22.760.257.799',
    });
  });

  it('[SUCCESS] shows the time Teletón gave, and how long ago', async () => {
    const result = await getTeleton();

    expect(result.updatedAt).toBe('<t:1794150000:f>');
    expect(result.updatedAgo).toBe('<t:1794150000:R>');
  });

  it('[SUCCESS] uses the current time when Teletón gives none', async () => {
    vi.mocked(getTeletonTotal).mockResolvedValue({
      amount: 1000,
      updatedAt: undefined,
    });

    const result = await getTeleton();

    expect(result.updatedAt).toMatch(/^<t:\d+:f>$/);
    expect(result.updatedAgo).toBeUndefined();
  });

  it('[SUCCESS] shows the total alone when the goal cannot be read', async () => {
    vi.mocked(getTeletonGoal).mockRejectedValue(new UpstreamError('down'));

    const result = await getTeleton();

    expect(result.goal).toBeUndefined();
    expect(result.amount).toBe('$21.493.010.747');
  });

  it('[SUCCESS] shows the total alone when the goal is not announced', async () => {
    vi.mocked(getTeletonGoal).mockResolvedValue(undefined);

    expect((await getTeleton()).goal).toBeUndefined();
  });

  it('[SUCCESS] draws a full bar and no remainder once the goal is passed', async () => {
    vi.mocked(getTeletonTotal).mockResolvedValue({ amount: 150, updatedAt: 1 });
    vi.mocked(getTeletonGoal).mockResolvedValue(100);

    const { goal } = await getTeleton();

    expect(goal).toMatchObject({
      percent: 150,
      bar: '███████████████',
      remaining: undefined,
    });
  });

  it('[SUCCESS] draws an empty bar when nothing has been raised', async () => {
    vi.mocked(getTeletonTotal).mockResolvedValue({ amount: 0, updatedAt: 1 });

    expect((await getTeleton()).goal).toMatchObject({
      percent: 0,
      bar: '░░░░░░░░░░░░░░░',
    });
  });
});
