import { describe, expect, it, vi } from 'vitest';
import { getErrorGif } from '../../../../service/business-logic/gif';
import { buildErrorReply } from '../../../../service/commands/shared/error-reply';
import { NotFoundError } from '../../../../service/helper/errors';

vi.mock('../../../../service/business-logic/gif', () => ({
  getErrorGif: vi.fn(),
}));

describe('buildErrorReply', () => {
  it('[ERROR] hides the message of a bug and sends no embed without a gif', async () => {
    vi.mocked(getErrorGif).mockResolvedValue(undefined);

    await expect(
      buildErrorReply(new Error('secret'), 'music', 'Algo se rompió'),
    ).resolves.toEqual({ content: 'Algo se rompió', embeds: [] });
  });

  it('[SUCCESS] shows the message of the error with the gif of the command', async () => {
    vi.mocked(getErrorGif).mockResolvedValue('https://g/v.gif');
    const error = new NotFoundError('🔍 No encontré eso.');

    const reply = await buildErrorReply(error, 'valorant', 'Algo se rompió');

    expect(getErrorGif).toHaveBeenCalledWith(error, 'valorant');
    expect(reply.content).toBe('🔍 No encontré eso.');
    expect(reply.embeds.map(embed => embed.toJSON().image)).toEqual([
      { url: 'https://g/v.gif' },
    ]);
  });
});
