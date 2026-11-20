import type { RESTPostAPIChatInputApplicationCommandsJSONBody } from 'discord.js';
import { describe, expect, it } from 'vitest';
import { commandList } from '../../../service/commands';
import {
  COMMAND_TEXTS,
  commandTextPaths,
  localizeCommand,
} from '../../../service/i18n/command-localizations';
import { Language } from '../../../service/i18n/types/i18n.types';

const DISCORD_TEXT_LIMIT = 100;
const commandsJson = commandList.map(command => command.data.toJSON());
const paths = commandsJson.flatMap(commandTextPaths);
const known = new Set(paths.map(({ path }) => path));

const sample: RESTPostAPIChatInputApplicationCommandsJSONBody = {
  name: 'demo',
  description: 'Demo command',
  options: [
    {
      type: 1,
      name: 'run',
      description: 'Runs it',
      options: [
        {
          type: 3,
          name: 'mode',
          description: 'The mode',
          choices: [
            { name: 'Fast', value: 'fast' },
            { name: 'Slow', value: 'slow' },
          ],
        },
      ],
    },
  ],
};

describe('COMMAND_TEXTS', () => {
  it.each([Language.SpanishLatam, Language.SpanishSpain])(
    '[ERROR] %s has no text of a command or option that does not exist',
    language => {
      const stale = Object.keys(COMMAND_TEXTS[language]).filter(
        path => !known.has(path),
      );

      expect(stale).toEqual([]);
    },
  );

  it.each([Language.SpanishLatam, Language.SpanishSpain])(
    '[ERROR] %s keeps every text within the 100 characters Discord allows',
    language => {
      const long = Object.entries(COMMAND_TEXTS[language])
        .filter(([, text]) => text.length > DISCORD_TEXT_LIMIT)
        .map(([path]) => path);

      expect(long).toEqual([]);
    },
  );

  it('[ERROR] Latin American Spanish describes every command, subcommand and option', () => {
    const missing = paths
      .filter(({ path }) => !path.includes('.choice.'))
      .filter(
        ({ path }) => COMMAND_TEXTS[Language.SpanishLatam][path] === undefined,
      )
      .map(({ path }) => path);

    expect(missing).toEqual([]);
  });

  it('[SUCCESS] keeps the English texts in the commands themselves', () => {
    expect(COMMAND_TEXTS[Language.English]).toEqual({});
    expect(paths.find(({ path }) => path === 'ping')?.text).toMatch(
      /^Checks that Quiltro is alive/,
    );
  });
});

describe('commandTextPaths', () => {
  it('[SUCCESS] lists the description of the command, its options and their choices', () => {
    expect(commandTextPaths(sample)).toEqual([
      { path: 'demo', text: 'Demo command' },
      { path: 'demo.run', text: 'Runs it' },
      { path: 'demo.run.mode', text: 'The mode' },
      { path: 'demo.run.mode.choice.fast', text: 'Fast' },
      { path: 'demo.run.mode.choice.slow', text: 'Slow' },
    ]);
  });
});

describe('localizeCommand', () => {
  it('[ERROR] adds no translations to a text that no language translates', () => {
    const localized = localizeCommand(sample);

    expect(localized.description_localizations).toBeUndefined();
    expect(localized.name).toBe('demo');
  });

  it('[SUCCESS] adds both Spanish texts to the descriptions, keeping the names in English', () => {
    const ping = commandsJson.find(command => command.name === 'ping');
    if (!ping) {
      throw new Error('no /ping');
    }

    const localized = localizeCommand(ping);

    expect(localized.name).toBe('ping');
    expect(localized.description).toBe(ping.description);
    expect(localized.description_localizations).toEqual({
      'es-ES': COMMAND_TEXTS[Language.SpanishLatam].ping,
      'es-419': COMMAND_TEXTS[Language.SpanishLatam].ping,
    });
  });

  it('[SUCCESS] uses the text of Spain when it has its own, and translates the choices', () => {
    const poll = commandsJson.find(command => command.name === 'poll');
    if (!poll) {
      throw new Error('no /poll');
    }

    const localized = localizeCommand(poll);
    const hours = localized.options?.find(option => option.name === 'hours');

    expect(hours?.description_localizations?.['es-419']).toBe(
      COMMAND_TEXTS[Language.SpanishLatam]['poll.hours'],
    );
    expect(
      hours && 'choices' in hours
        ? hours.choices?.find(choice => choice.value === 168)
            ?.name_localizations
        : undefined,
    ).toEqual({ 'es-ES': '1 semana', 'es-419': '1 semana' });
  });

  it('[SUCCESS] prefers the text of Spain over the Latin American one', () => {
    const fuel = commandsJson.find(command => command.name === 'fuel');
    if (!fuel) {
      throw new Error('no /fuel');
    }

    expect(localizeCommand(fuel).description_localizations).toEqual({
      'es-ES': COMMAND_TEXTS[Language.SpanishSpain].fuel,
      'es-419': COMMAND_TEXTS[Language.SpanishLatam].fuel,
    });
  });

  it('[SUCCESS] translates the options of a subcommand under its own path', () => {
    const music = commandsJson.find(command => command.name === 'music');
    const play = localizeCommand(music ?? sample).options?.find(
      option => option.name === 'play',
    );
    const query =
      play && 'options' in play
        ? play.options?.find(option => option.name === 'query')
        : undefined;

    expect(query?.description_localizations?.['es-419']).toBe(
      COMMAND_TEXTS[Language.SpanishLatam]['music.play.query'],
    );
    expect(query?.description_localizations?.['es-ES']).toBe(
      COMMAND_TEXTS[Language.SpanishSpain]['music.play.query'],
    );
  });
});
