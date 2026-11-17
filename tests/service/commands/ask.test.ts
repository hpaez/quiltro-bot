import { describe, expect, it, vi } from 'vitest';
import { askAi } from '../../../service/business-logic/ai';
import * as ask from '../../../service/commands/ask';
import { UserError } from '../../../service/helper/errors';
import { fakeSlash, firstReply } from '../../support/discord';

vi.mock('../../../service/business-logic/ai', () => ({
  MAX_QUESTION: 1000,
  askAi: vi.fn(),
}));

describe('/ask', () => {
  it('[ERROR] lets the error of the limits go through', async () => {
    vi.mocked(askAi).mockRejectedValueOnce(new UserError('Espera'));
    const { interaction, editReply } = fakeSlash({
      strings: { question: 'hola' },
    });

    await expect(ask.execute(interaction)).rejects.toThrow('Espera');
    expect(editReply).not.toHaveBeenCalled();
  });

  it('[SUCCESS] answers with an embed of Gemini, and never pings anybody', async () => {
    vi.mocked(askAi).mockResolvedValue({
      question: '¿Qué es un byte?',
      answer: 'Un byte son 8 bits.',
      truncated: false,
      used: 2,
      limit: 20,
    });
    const { interaction, editReply } = fakeSlash({
      userId: 'ana',
      strings: { question: '¿Qué es un byte?' },
    });

    await ask.execute(interaction);

    expect(askAi).toHaveBeenCalledWith({
      userId: 'ana',
      question: '¿Qué es un byte?',
      now: expect.any(Number) as unknown,
    });
    const reply = firstReply(editReply) as {
      embeds: { toJSON: () => Record<string, unknown> }[];
      allowedMentions: unknown;
    };
    expect(reply.embeds[0]?.toJSON()).toMatchObject({
      title: '❓ ¿Qué es un byte?',
      description: 'Un byte son 8 bits.',
      footer: { text: expect.stringContaining('2/20') as unknown },
    });
    expect(reply.allowedMentions).toEqual({ parse: [] });
  });
});
