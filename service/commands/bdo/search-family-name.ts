import { SearchMethod } from '../../integrations/black-desert-online/black-desert-online.types';
import { createBdoSearchCommand } from './create-search-command';

export const { data, execute } = createBdoSearchCommand({
  name: 'search-family-name',
  description: 'Search a player on Black Desert Online SA with the family name',
  optionDescription:
    'Write your family name to search on Black Desert Online SA',
  method: SearchMethod.FamilyName,
});
