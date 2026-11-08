import { getTeletonTotal } from '../integrations/teleton';
import type { TeletonEmbedData } from './embed.types';
import { discordTimestamp } from '../helper/date';

/**
 * Tells how much money the Teletón has raised so far.
 *
 * @returns The amount and the moment it was read.
 * @throws {UpstreamError} When Teletón does not answer.
 */
export async function getTeleton(): Promise<TeletonEmbedData> {
  const amount = await getTeletonTotal();

  return {
    amount: `$${amount}`,
    checkedAt: discordTimestamp(Date.now(), 'f'),
  };
}
