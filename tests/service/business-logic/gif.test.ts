import { afterEach, describe, expect, it, vi } from 'vitest';
import { getOptionalGif } from '../../../service/business-logic/gif';
import { getGif } from '../../../service/integrations/giphy';

vi.mock('../../../service/integrations/giphy');

afterEach(() => {
  vi.useRealTimers();
});

describe('getOptionalGif', () => {
  it('[ERROR] gives nothing when Giphy fails', async () => {
    vi.mocked(getGif).mockRejectedValue(new Error('down'));

    await expect(getOptionalGif('cats')).resolves.toBeUndefined();
  });

  it('[ERROR] gives nothing when Giphy takes more than a few seconds', async () => {
    vi.useFakeTimers();
    vi.mocked(getGif).mockReturnValue(new Promise(() => undefined));

    const gif = getOptionalGif('cats');
    await vi.advanceTimersByTimeAsync(3500);

    await expect(gif).resolves.toBeUndefined();
  });

  it('[SUCCESS] gives the gif of the search', async () => {
    vi.mocked(getGif).mockResolvedValue('https://g/cat.gif');

    await expect(getOptionalGif('cats')).resolves.toBe('https://g/cat.gif');
    expect(getGif).toHaveBeenCalledWith('cats');
  });
});
