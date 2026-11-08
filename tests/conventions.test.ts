import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const TESTS_DIR = __dirname;

/** Every test file of the project, with its path inside `tests/`. */
const testFiles = readdirSync(TESTS_DIR, { recursive: true, encoding: 'utf8' })
  .filter(file => file.endsWith('.test.ts'))
  .sort();

interface Found {
  /** Line of the test (1-based). */
  line: number;
  indent: number;
  label: string | undefined;
}

/**
 * Finds the titles of the tests of a file, in order, and the label each one starts with.
 *
 * @param source - Text of the test file.
 * @returns The tests and the `describe` lines that open a new group.
 */
function scan(source: string): { tests: Found[]; groups: Found[] } {
  const tests: Found[] = [];
  const groups: Found[] = [];
  const pattern =
    /^( *)(describe|it)(?:\.each\([\s\S]*?\))?\(\s*(?:(['"`])(\[(?:ERROR|SUCCESS)\])?)?/gm;

  for (const match of source.matchAll(pattern)) {
    const found: Found = {
      line: source.slice(0, match.index).split('\n').length,
      indent: (match[1] ?? '').length,
      label: match[4],
    };
    (match[2] === 'it' ? tests : groups).push(found);
  }
  return { tests, groups };
}

describe('conventions of the tests', () => {
  it.each(testFiles)(
    '[ERROR] %s: every test says if it checks an error or a success',
    file => {
      const { tests } = scan(readFileSync(join(TESTS_DIR, file), 'utf8'));

      const unlabeled = tests
        .filter(test => test.label === undefined)
        .map(test => `line ${test.line}`);

      expect(unlabeled, 'tests without [ERROR] or [SUCCESS]').toEqual([]);
    },
  );

  it.each(testFiles)(
    '[ERROR] %s: the errors come first and the successes last',
    file => {
      const { tests, groups } = scan(
        readFileSync(join(TESTS_DIR, file), 'utf8'),
      );
      const events = [
        ...tests.map(test => ({ ...test, kind: 'test' as const })),
        ...groups.map(group => ({ ...group, kind: 'group' as const })),
      ].sort((a, b) => a.line - b.line);

      const succeededAt = new Map<number, number>();
      const misplaced: string[] = [];
      for (const event of events) {
        // A new group starts a new order for everything inside it.
        for (const indent of succeededAt.keys()) {
          if (
            indent > event.indent ||
            (event.kind === 'group' && indent >= event.indent + 2)
          ) {
            succeededAt.delete(indent);
          }
        }
        if (event.kind !== 'test') continue;
        if (event.label === '[SUCCESS]')
          succeededAt.set(event.indent, event.line);
        else if (event.label === '[ERROR]' && succeededAt.has(event.indent)) {
          misplaced.push(
            `line ${event.line} (after the success of line ${succeededAt.get(event.indent)})`,
          );
        }
      }

      expect(misplaced, 'errors written after a success').toEqual([]);
    },
  );

  it('[SUCCESS] finds the test files', () => {
    expect(testFiles.length).toBeGreaterThan(10);
  });
});
