import { EmbedBuilder } from 'discord.js';
import type { AiAnswer } from '../../business-logic/types/ai.types';
import { shorten } from '../../helper/string';

const GEMINI_COLOR = 0x4e86f8;
const GEMINI_ICON_URL =
  'https://www.google.com/s2/favicons?domain=gemini.google.com&sz=64';
const MAX_TITLE = 256;
const TRUNCATED_NOTE =
  '-# ✂️ La respuesta era más larga y quedó cortada. Prueba con una pregunta más concreta.';

/**
 * Builds the embed with the answer of the AI.
 *
 * @param data - The question, the answer and the daily count, from the business logic.
 * @returns The embed ready to be sent.
 */
export function buildAiEmbed(data: AiAnswer): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(GEMINI_COLOR)
    .setAuthor({ name: 'Gemini', iconURL: GEMINI_ICON_URL })
    .setTitle(shorten(`❓ ${data.question}`, MAX_TITLE))
    .setDescription(
      data.truncated ? `${data.answer}\n\n${TRUNCATED_NOTE}` : data.answer,
    )
    .setFooter({
      text: `Recuerda que Gemini puede equivocarse · Preguntas de hoy: ${data.used}/${data.limit}`,
    })
    .setTimestamp();
}
