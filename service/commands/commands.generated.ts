import type { Command } from './types/command.types';
import * as commandAirquality from './airquality';
import * as commandAsk from './ask';
import * as commandAvatar from './avatar';
import * as commandBattlefield from './battlefield';
import * as commandBdo from './bdo';
import * as commandBdotimer from './bdotimer';
import * as commandCrypto from './crypto';
import * as commandDeals from './deals';
import * as commandDomain from './domain';
import * as commandEarthquake from './earthquake';
import * as commandFreegames from './freegames';
import * as commandHelldivers from './helldivers';
import * as commandImdb from './imdb';
import * as commandJustwatch from './justwatch';
import * as commandLevel from './level';
import * as commandMod from './mod';
import * as commandMusic from './music';
import * as commandNotify from './notify';
import * as commandPing from './ping';
import * as commandPlaylist from './playlist';
import * as commandPoll from './poll';
import * as commandRates from './rates';
import * as commandRolemenu from './rolemenu';
import * as commandServerinfo from './serverinfo';
import * as commandSolotodo from './solotodo';
import * as commandStatus from './status';
import * as commandSteam from './steam';
import * as commandStock from './stock';
import * as commandTeleton from './teleton';
import * as commandTracking from './tracking';
import * as commandUserinfo from './userinfo';
import * as commandValorant from './valorant';
import * as commandWeather from './weather';
import * as commandWelcome from './welcome';

export const commandModules = [
  commandAirquality,
  commandAsk,
  commandAvatar,
  commandBattlefield,
  commandBdo,
  commandBdotimer,
  commandCrypto,
  commandDeals,
  commandDomain,
  commandEarthquake,
  commandFreegames,
  commandHelldivers,
  commandImdb,
  commandJustwatch,
  commandLevel,
  commandMod,
  commandMusic,
  commandNotify,
  commandPing,
  commandPlaylist,
  commandPoll,
  commandRates,
  commandRolemenu,
  commandServerinfo,
  commandSolotodo,
  commandStatus,
  commandSteam,
  commandStock,
  commandTeleton,
  commandTracking,
  commandUserinfo,
  commandValorant,
  commandWeather,
  commandWelcome,
] satisfies Command[];
