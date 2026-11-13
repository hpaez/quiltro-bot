import type { Command } from './types/command.types';
import * as commandAirquality from './airquality';
import * as commandAsk from './ask';
import * as commandBattlefield from './battlefield';
import * as commandBlackdesert from './blackdesert';
import * as commandCrypto from './crypto';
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

export const commandModules = [
  commandAirquality,
  commandAsk,
  commandBattlefield,
  commandBlackdesert,
  commandCrypto,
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
] satisfies Command[];
