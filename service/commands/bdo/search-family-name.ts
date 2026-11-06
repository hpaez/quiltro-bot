import { SearchMethod } from '../../integrations/bdo/types';
import { createBdoSearchCommand } from './create-search-command';

/**
 * `/search-family-name`: finds a Black Desert Online SA player by family name.
 * `data` is the slash command definition and `execute` runs it.
 */
export const { data, execute } = createBdoSearchCommand({
  name: 'search-family-name',
  description:
    'Find a Black Desert Online SA player (main character, class, level, guild) by family name',
  optionDescription: 'Family name of the player (the account name)',
  method: SearchMethod.FamilyName,
});
