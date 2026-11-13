import { discordTimestamp } from '../helper/date';
import { NotFoundError, UserError } from '../helper/errors';
import { formatPrice } from '../helper/price';
import { getBipBalance } from '../integrations/bip';
import type { BipEmbedData, BipField } from './types/bip.types';

const CARD_NUMBER = /^\d{8,10}$/;
const NOT_AVAILABLE = 'N/D';

/**
 * Gets the balance of a bip! card.
 *
 * @param text - Number of the card, as the user wrote it (spaces and dashes are fine).
 * @returns What the embed shows.
 * @throws {UserError} When the text is not a card number.
 * @throws {NotFoundError} When the card does not exist or cannot be loaded.
 * @throws {UpstreamError} When the portal fails.
 */
export async function getBipCard(text: string): Promise<BipEmbedData> {
  const number = text.replace(/[\s-]/g, '');
  if (!CARD_NUMBER.test(number)) {
    throw new UserError(
      '🚌 Escribe el número de la tarjeta bip! (8 a 10 dígitos, está al reverso).',
    );
  }

  const card = await getBipBalance(number);
  if (card.balance === undefined) {
    throw new NotFoundError(
      `🔍 No encontré la tarjeta bip! **${number}**${card.status ? ` (${card.status})` : ''}. Revisa el número que está al reverso.`,
      'bus',
    );
  }

  const fields: BipField[] = [
    {
      name: '📅 Saldo al',
      value: card.date
        ? `${discordTimestamp(card.date, 'f')} (${discordTimestamp(card.date)})`
        : NOT_AVAILABLE,
      inline: true,
    },
    {
      name: card.valid ? '✅ Estado' : '⚠️ Estado',
      value: card.status ?? NOT_AVAILABLE,
      inline: true,
    },
  ];

  return {
    title: `🚌 Tarjeta bip! ${card.number ?? number}`,
    description: `### 💰 ${formatPrice(card.balance)}`,
    fields,
    source: 'Datos de bip!',
  };
}
