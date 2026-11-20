/* eslint-disable camelcase */
import type {
  LocalizationMap,
  RESTPostAPIChatInputApplicationCommandsJSONBody,
} from 'discord.js';
import { esESCommands } from './commands/es-es';
import { es419Commands } from './commands/es-419';
import { LANGUAGE_LIST, LANGUAGES } from './languages';
import type {
  CommandOptionJSON as OptionJSON,
  CommandTextPath,
  CommandTexts,
} from './types/i18n.types';
import { Language } from './types/i18n.types';

/** The slash command texts each language has of its own (English is the one written in the commands). */
export const COMMAND_TEXTS: Record<Language, CommandTexts> = {
  [Language.English]: {},
  [Language.SpanishSpain]: esESCommands,
  [Language.SpanishLatam]: es419Commands,
};

/**
 * Finds a command text in a language, or in its fallbacks.
 *
 * @param language - The language.
 * @param path - Path of the text (`fuel.commune`).
 * @returns The text, or `undefined` when no language of the chain has it.
 */
const findText = (language: Language, path: string): string | undefined =>
  [language, ...LANGUAGES[language].fallbacks]
    .map(next => COMMAND_TEXTS[next][path])
    .find(text => text !== undefined);

/**
 * Builds the translations Discord shows of one text, for each language but English.
 *
 * @param path - Path of the text.
 * @returns The translations by Discord locale, or `undefined` when there are none.
 */
function localizationsOf(path: string): LocalizationMap | undefined {
  const map: LocalizationMap = {};

  for (const info of LANGUAGE_LIST) {
    if (info.language === Language.English) {
      continue;
    }
    const text = findText(info.language, path);
    if (text === undefined) {
      continue;
    }
    for (const locale of info.discordLocales) {
      map[locale] = text;
    }
  }

  return Object.keys(map).length > 0 ? map : undefined;
}

/**
 * Adds the translations to an option, its choices and its own options.
 *
 * @param option - The option, as Discord gets it.
 * @param parent - Path of the command or subcommand that has it.
 * @returns A new option with its translations.
 */
function localizeOption(option: OptionJSON, parent: string): OptionJSON {
  const path = `${parent}.${option.name}`;

  return {
    ...option,
    description_localizations: localizationsOf(path),
    ...(option.choices && {
      choices: option.choices.map(choice => ({
        ...choice,
        name_localizations: localizationsOf(
          `${path}.choice.${String(choice.value)}`,
        ),
      })),
    }),
    ...(option.options && {
      options: option.options.map(child => localizeOption(child, path)),
    }),
  } as OptionJSON;
}

/**
 * Adds to a command the texts of every language, so each person sees its descriptions and
 * choices in the language of their Discord. The names of commands and options stay in English.
 *
 * @param command - The command, as Discord gets it.
 * @returns A new command with its translations.
 */
export function localizeCommand(
  command: RESTPostAPIChatInputApplicationCommandsJSONBody,
): RESTPostAPIChatInputApplicationCommandsJSONBody {
  return {
    ...command,
    description_localizations: localizationsOf(command.name),
    ...(command.options && {
      options: (command.options as OptionJSON[]).map(option =>
        localizeOption(option, command.name),
      ),
    }),
  };
}

/**
 * Lists the texts a person reads in an option: its description, its choices and those of its options.
 *
 * @param option - The option.
 * @param parent - Path of the command or subcommand that has it.
 * @returns The paths with their English text.
 */
function optionTextPaths(
  option: OptionJSON,
  parent: string,
): CommandTextPath[] {
  const path = `${parent}.${option.name}`;

  return [
    { path, text: option.description },
    ...(option.choices ?? []).map(choice => ({
      path: `${path}.choice.${String(choice.value)}`,
      text: choice.name,
    })),
    ...(option.options ?? []).flatMap(child => optionTextPaths(child, path)),
  ];
}

/**
 * Lists every text a person reads in a command, to check that each language translates them all.
 *
 * @param command - The command, as Discord gets it.
 * @returns The paths with their English text.
 */
export function commandTextPaths(
  command: RESTPostAPIChatInputApplicationCommandsJSONBody,
): CommandTextPath[] {
  return [
    { path: command.name, text: command.description },
    ...((command.options ?? []) as OptionJSON[]).flatMap(option =>
      optionTextPaths(option, command.name),
    ),
  ];
}
