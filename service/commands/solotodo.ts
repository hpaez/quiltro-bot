import { getSolotodo } from '../business-logic/solotodo';
import { defineSearchCommand } from './shared/search-command';
import { buildShoppingEmbed } from './shared/shopping-embed';

/** The `/solotodo` slash command: cheapest offers of a product in Chilean stores. */
export const { data, execute } = defineSearchCommand({
  name: 'solotodo',
  description: 'Finds the cheapest price of a product in Chilean stores',
  hint: 'Product or model (e.g. rtx 4060, ryzen 5 5600)',
  reply: async term => ({
    embeds: [buildShoppingEmbed(await getSolotodo(term))],
  }),
});
