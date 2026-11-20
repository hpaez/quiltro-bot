import { discordTimestamp } from '../helper/date';
import { NotFoundError, UserError } from '../helper/errors';
import { formatPrice } from '../helper/price';
import { getBipBalance } from '../integrations/bip';
import type { BipEmbedData, BipField } from './types/bip.types';
import { t } from '../i18n/i18n';

const CARD_NUMBER = /^\d{8,10}$/;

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
    throw new UserError(t({ id: 'bip.invalidNumber' }));
  }

  const card = await getBipBalance(number);
  if (card.balance === undefined) {
    throw new NotFoundError(
      t({
        id: 'bip.notFound',
        params: { number, status: card.status ? ` (${card.status})` : '' },
      }),
      'bus',
    );
  }

  const fields: BipField[] = [
    {
      name: t({ id: 'bip.balanceAt' }),
      value: card.date
        ? `${discordTimestamp(card.date, 'f')} (${discordTimestamp(card.date)})`
        : t({ id: 'common.notAvailable' }),
      inline: true,
    },
    {
      name: t({ id: card.valid ? 'bip.statusValid' : 'bip.statusInvalid' }),
      value: card.status ?? t({ id: 'common.notAvailable' }),
      inline: true,
    },
  ];

  return {
    title: t({ id: 'bip.title', params: { number: card.number ?? number } }),
    description: `### 💰 ${formatPrice(card.balance)}`,
    fields,
    source: t({ id: 'bip.source' }),
  };
}
