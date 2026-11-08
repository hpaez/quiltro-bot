import { getCrypto } from '../business-logic/crypto';
import { buildMarketEmbed } from './shared/market-embed';
import { defineSearchCommand } from './shared/search-command';

/** The `/crypto` slash command: latest price and changes of a cryptocurrency. */
export const { data, execute } = defineSearchCommand({
  name: 'crypto',
  description: 'Price and changes of a cryptocurrency, in dollars and pesos',
  hint: 'Symbol or name (e.g. BTC, ethereum)',
  reply: async term => ({ embeds: [buildMarketEmbed(await getCrypto(term))] }),
});
