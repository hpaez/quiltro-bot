import * as ping from './ping';
import * as justWatch from './justwatch';
import * as steam from './steam';
import * as accuweather from './accuweather';
import * as searchFamilyNameBDO from './bdo/search-family-name';
import * as searchCharacterNameBDO from './bdo/search-character-name';

export const commands = {
  ping,
  justWatch,
  steam,
  weather: accuweather,
  searchFamilyNameBDO,
  searchCharacterNameBDO,
};
