import { describe, expect, it } from 'vitest';
import { commandList, commands } from '../../../service/commands';

const MAX_OPTIONS = 25;
const MAX_CHOICES = 25;
const MAX_TEXT = 100;

describe('commandList', () => {
  it('[ERROR] has no two commands with the same name', () => {
    const names = commandList.map(command => command.data.name);

    expect(new Set(names).size).toBe(names.length);
  });

  it.each(commandList.map(command => [command.data.name, command] as const))(
    '[ERROR] /%s only uses what Discord accepts',
    (_, command) => {
      const json = command.data.toJSON();

      expect(json.name).toMatch(/^[a-z0-9_-]{1,32}$/);
      expect(json.description.length).toBeGreaterThan(0);
      expect(json.description.length).toBeLessThanOrEqual(MAX_TEXT);

      const options = json.options ?? [];
      expect(options.length).toBeLessThanOrEqual(MAX_OPTIONS);

      let optionalSeen = false;
      for (const option of options as {
        name: string;
        description: string;
        required?: boolean;
        choices?: { name: string; value: string | number }[];
      }[]) {
        expect(option.name).toMatch(/^[a-z0-9_-]{1,32}$/);
        expect(option.description.length).toBeGreaterThan(0);
        expect(option.description.length).toBeLessThanOrEqual(MAX_TEXT);
        // Discord rejects a required option that comes after an optional one.
        if (option.required) expect(optionalSeen).toBe(false);
        else optionalSeen = true;

        expect(option.choices?.length ?? 0).toBeLessThanOrEqual(MAX_CHOICES);
        for (const choice of option.choices ?? []) {
          expect(choice.name.length).toBeLessThanOrEqual(MAX_TEXT);
        }
      }
    },
  );

  it('[SUCCESS] gives each command a function that runs it', () => {
    for (const command of commandList)
      expect(command.execute).toBeTypeOf('function');
  });

  it('[SUCCESS] finds every command by the name Discord sends', () => {
    expect(commands.size).toBe(commandList.length);
    for (const command of commandList)
      expect(commands.get(command.data.name)).toBe(command);
  });
});
