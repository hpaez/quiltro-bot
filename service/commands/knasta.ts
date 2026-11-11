import { getKnasta } from '../business-logic/knasta';
import { defineSearchCommand } from './shared/search-command';
import { buildShoppingEmbed } from './shared/shopping-embed';

export const { data, execute } = defineSearchCommand({
  name: 'knasta',
  description: 'Searches a product on Knasta and shows its price drops',
  hint: 'Product to search (e.g. audifonos sony)',
  reply: async term => ({
    embeds: [buildShoppingEmbed(await getKnasta(term))],
  }),
});
