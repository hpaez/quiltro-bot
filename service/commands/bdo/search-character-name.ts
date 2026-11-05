import { SearchMethod } from '../../integrations/black-desert-online/black-desert-online.types';
import { createBdoSearchCommand } from './create-search-command';

export const { data, execute } = createBdoSearchCommand({
  name: 'search-character-name',
  description:
    'Search a player on Black Desert Online SA with the character name',
  optionDescription:
    'Write your character name to search on Black Desert Online SA',
  method: SearchMethod.CharacterName,
});
