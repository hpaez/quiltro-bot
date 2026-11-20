import type { Command } from './types/command.types';
import * as commandAirquality from './airquality';
import * as commandBattlefield from './battlefield';
import * as commandBip from './bip';
import * as commandBlackdesert from './blackdesert';
import * as commandCard from './card';
import * as commandConfig from './config';
import * as commandCrypto from './crypto';
import * as commandCs2 from './cs2';
import * as commandDeals from './deals';
import * as commandDomain from './domain';
import * as commandEarthquake from './earthquake';
import * as commandFreegames from './freegames';
import * as commandFuel from './fuel';
import * as commandHelldivers from './helldivers';
import * as commandJustwatch from './justwatch';
import * as commandMusic from './music';
import * as commandPing from './ping';
import * as commandPlaylist from './playlist';
import * as commandPoll from './poll';
import * as commandRates from './rates';
import * as commandSolotodo from './solotodo';
import * as commandStatus from './status';
import * as commandSteam from './steam';
import * as commandStock from './stock';
import * as commandTeleton from './teleton';
import * as commandTracking from './tracking';
import * as commandValorant from './valorant';
import * as commandWeather from './weather';
import * as commandWow from './wow';

export const commandModules = [
  commandAirquality,
  commandBattlefield,
  commandBip,
  commandBlackdesert,
  commandCard,
  commandConfig,
  commandCrypto,
  commandCs2,
  commandDeals,
  commandDomain,
  commandEarthquake,
  commandFreegames,
  commandFuel,
  commandHelldivers,
  commandJustwatch,
  commandMusic,
  commandPing,
  commandPlaylist,
  commandPoll,
  commandRates,
  commandSolotodo,
  commandStatus,
  commandSteam,
  commandStock,
  commandTeleton,
  commandTracking,
  commandValorant,
  commandWeather,
  commandWow,
] satisfies Command[];
