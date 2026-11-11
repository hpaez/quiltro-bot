import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import type { Entry } from './types/generate-registry.types.js';

const SERVICE_DIR = join(process.cwd(), 'service');

/**
 * Lists what a folder holds: `<name>.ts` files and `<name>/index.ts` folders.
 *
 * @param folder - Folder inside `service/`.
 * @returns The entries, in alphabetical order.
 */
function listEntries(folder: string): Entry[] {
  const dir = join(SERVICE_DIR, folder);

  return readdirSync(dir)
    .sort()
    .flatMap((item): Entry[] => {
      const path = join(dir, item);

      if (statSync(path).isDirectory()) {
        const index = join(path, 'index.ts');
        return existsSync(index) ? [{ name: item, file: index }] : [];
      }

      const isModule = item.endsWith('.ts') && !item.endsWith('.test.ts');
      return isModule && item !== 'index.ts'
        ? [{ name: item.slice(0, -'.ts'.length), file: path }]
        : [];
    });
}

/**
 * Tells if a file exports every one of the given names, as `export const x`,
 * `export const { x, y }` or `export function x`. Files that do not (helpers
 * that live next to the commands) are not part of the list.
 *
 * @param file - The file to read.
 * @param names - Names that must be exported.
 * @returns Whether all of them are exported.
 */
function exportsAll(file: string, names: string[]): boolean {
  const source = readFileSync(file, 'utf8');

  return names.every(name =>
    new RegExp(
      `export\\s+(?:const|let|function|async\\s+function)\\s+(?:\\{[^}]*\\b)?${name}\\b`,
    ).test(source),
  );
}

/**
 * @param prefix - Start of the identifier, e.g. `command`.
 * @param name - File or folder name, e.g. `search-guild`.
 * @returns A camelCase identifier, e.g. `commandSearchGuild`.
 */
function identifier(prefix: string, name: string): string {
  const words = name.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  return [
    prefix,
    ...words.map(word => word.charAt(0).toUpperCase() + word.slice(1)),
  ].join('');
}

/**
 * Writes the generated list of one folder.
 *
 * @param folder - Folder inside `service/`.
 * @param names - Names every module of the folder must export.
 * @param render - Builds the lines of the file from the modules found.
 * @returns How many modules were found.
 */
function writeList(
  folder: string,
  names: string[],
  render: (modules: Entry[]) => string[],
): number {
  const modules = listEntries(folder).filter(entry =>
    exportsAll(entry.file, names),
  );
  const output = join(SERVICE_DIR, folder, `${folder}.generated.ts`);
  const next = [...render(modules), ''].join('\n');
  const previous = existsSync(output) ? readFileSync(output, 'utf8') : '';

  if (next !== previous) {
    writeFileSync(output, next);
  }

  return modules.length;
}

const commandCount = writeList('commands', ['data', 'execute'], modules => [
  "import type { Command } from './types/command.types';",
  ...modules.map(
    ({ name }) =>
      `import * as ${identifier('command', name)} from './${name}';`,
  ),
  '',
  'export const commandModules = [',
  ...modules.map(({ name }) => `  ${identifier('command', name)},`),
  '] satisfies Command[];',
]);

const eventCount = writeList('events', ['event'], modules => [
  "import type { AnyBotEvent } from './types/event.types';",
  ...modules.map(
    ({ name }) => `import * as ${identifier('event', name)} from './${name}';`,
  ),
  '',
  'export const eventModules = [',
  ...modules.map(({ name }) => `  ${identifier('event', name)}.event,`),
  '] satisfies AnyBotEvent[];',
]);

process.stdout.write(
  `Registry: ${commandCount} commands and ${eventCount} events\n`,
);
