import { describe, expect, it } from 'vitest';
import type { AiAnswer } from '../../../../service/business-logic/types/ai.types';
import { buildAiEmbed } from '../../../../service/commands/embeds/ai';

const answer: AiAnswer = {
  question: '¿Qué es un byte?',
  answer: 'Un byte son **8 bits**.',
  truncated: false,
  used: 3,
  limit: 20,
};

describe('buildAiEmbed', () => {
  it('[ERROR] warns that the answer was cut', () => {
    const embed = buildAiEmbed({ ...answer, truncated: true }).toJSON();

    expect(embed.description).toContain('Un byte son **8 bits**.');
    expect(embed.description).toContain('quedó cortada');
  });

  it('[SUCCESS] shows the question, the answer, Gemini and the daily count', () => {
    expect(buildAiEmbed(answer).toJSON()).toMatchObject({
      author: { name: 'Gemini' },
      title: '❓ ¿Qué es un byte?',
      description: 'Un byte son **8 bits**.',
      footer: {
        text: 'Respuesta de Gemini: puede equivocarse · Preguntas de hoy: 3/20',
      },
    });
  });

  it('[SUCCESS] shortens a long question to fit the title', () => {
    const { title } = buildAiEmbed({
      ...answer,
      question: 'a'.repeat(1000),
    }).toJSON();

    expect(title).toHaveLength(256);
    expect(title?.endsWith('…')).toBe(true);
  });
});
