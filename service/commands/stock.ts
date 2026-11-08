import { getStock } from '../business-logic/stock';
import { buildMarketEmbed } from './shared/market-embed';
import { defineSearchCommand } from './shared/search-command';

/** The `/stock` slash command: latest price of a stock, fund or index. */
export const { data, execute } = defineSearchCommand({
  name: 'stock',
  description: 'Price of a stock, fund or index (Chilean or international)',
  hint: 'Name or ticker (e.g. copec, SQM-B, AAPL)',
  reply: async term => ({ embeds: [buildMarketEmbed(await getStock(term))] }),
});
