import { SearchMethod } from '../../integrations/bdo/types';
import { createBdoSearchCommand } from './create-search-command';

/**
 * `/search-character-name`: finds a Black Desert Online SA player by character name.
 * `data` is the slash command definition and `execute` runs it.
 */
export const { data, execute } = createBdoSearchCommand({
  name: 'search-character-name',
  description:
    'Find a Black Desert Online SA player (main character, class, level, guild) by character name',
  optionDescription: 'Name of any character of the player',
  method: SearchMethod.CharacterName,
});
