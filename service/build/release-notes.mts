import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type {
  Change,
  PublishedReleases,
  Release,
  Section,
} from './types/release-notes.types.js';

const TITLE = /^(?<type>[a-z]+)(?:\((?<scope>[^)]*)\))?!?: (?<text>.+)$/;
const LANE_ITEM = /^\* (?<title>.+ \(#\d+\))$/gm;
const RELEASE_COMMIT = 'chore(release):';
const COMMIT_END = '\u0000';
const FIRST_RELEASE =
  'First release with notes. Earlier changes are in the history of commits.';
const CHANGELOG_HEADER =
  '# Changelog\n\nWritten by the deploy from the [releases](https://github.com/hpaez/quiltro-bot/releases). To correct an entry, edit its release.';

const SECTIONS: readonly Section[] = [
  { title: 'Features', types: ['feat'] },
  { title: 'Fixes', types: ['fix', 'perf', 'revert'] },
  { title: 'Other changes' },
];

/**
 * Lists the titles a commit brings. A lane reaches `main` as one commit whose
 * body names the pull requests it joined (`* feat: … (#12)`): those count
 * instead of the title of the lane.
 *
 * @param message - The whole message of the commit.
 * @returns The titles of its changes.
 */
function titlesOf(message: string): string[] {
  const items = [...message.matchAll(LANE_ITEM)].flatMap(match =>
    match.groups?.title ? [match.groups.title] : [],
  );
  const title = message.trim().split('\n')[0] ?? '';
  return items.length > 0 ? items : [title];
}

/**
 * @param title - Title of a commit (`fix(deps): update x (#1)`).
 * @returns The change, with its type apart.
 */
function readChange(title: string): Change {
  const { type = '', scope, text = title } = TITLE.exec(title)?.groups ?? {};
  return { type, text: scope ? `**${scope}:** ${text}` : text };
}

/**
 * Writes the notes of a release, grouped by kind of change.
 *
 * @param messages - Messages of its commits, newest first.
 * @returns The notes, in Markdown.
 */
export function renderNotes(messages: readonly string[]): string {
  const changes = messages
    .flatMap(titlesOf)
    .filter(title => title !== '' && !title.startsWith(RELEASE_COMMIT))
    .map(readChange);
  const known = SECTIONS.flatMap(({ types }) => types ?? []);

  return SECTIONS.flatMap(({ title, types }) => {
    const lines = changes
      .filter(({ type }) =>
        types ? types.includes(type) : !known.includes(type),
      )
      .map(({ text }) => `- ${text}`);
    return lines.length > 0 ? [`### ${title}\n\n${lines.join('\n')}`] : [];
  }).join('\n\n');
}

/**
 * Adds the release just published when the list does not bring it yet: GitHub
 * can take a few seconds to show a new release in it.
 *
 * @param input - The list and the release just published.
 * @returns The releases, newest first.
 */
export function addPublished({
  releases,
  published,
}: PublishedReleases): readonly Release[] {
  return releases.some(release => release.tag_name === published.tag_name)
    ? releases
    : [published, ...releases];
}

/**
 * Writes the whole changelog with the same notes the releases have.
 *
 * @param releases - The releases, newest first.
 * @returns The content of `CHANGELOG.md`.
 */
export function renderChangelog(releases: readonly Release[]): string {
  const entries = releases
    .filter(release => !release.draft)
    .map(release =>
      `## ${release.tag_name}\n\n${(release.body ?? '').replaceAll('\r\n', '\n').trim()}`.trim(),
    );
  return `${[CHANGELOG_HEADER, ...entries].join('\n\n')}\n`;
}

/**
 * Reads the commits since a release, without the ones merged inside others.
 *
 * @param previous - Tag of that release.
 * @returns Their messages, newest first.
 */
function readMessages(previous: string): string[] {
  return execFileSync(
    'git',
    ['log', '--first-parent', '--format=%B%x00', `${previous}..HEAD`],
    { encoding: 'utf8' },
  )
    .split(COMMIT_END)
    .map(message => message.trim())
    .filter(Boolean);
}

/**
 * Runs the script: `notes --previous <tag>` or
 * `changelog --releases <file> --published <file>`.
 *
 * @returns The text to print.
 * @throws {Error} When the command is not one of those.
 */
function run(): string {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      previous: { type: 'string', default: '' },
      releases: { type: 'string', default: '' },
      published: { type: 'string', default: '' },
    },
  });

  switch (positionals[0]) {
    case 'notes':
      return values.previous
        ? `${renderNotes(readMessages(values.previous))}\n`
        : `${FIRST_RELEASE}\n`;
    case 'changelog': {
      const pages = JSON.parse(
        readFileSync(values.releases, 'utf8'),
      ) as Release[][];
      const releases = pages.flat();
      return renderChangelog(
        values.published
          ? addPublished({
              releases,
              published: JSON.parse(
                readFileSync(values.published, 'utf8'),
              ) as Release,
            })
          : releases,
      );
    }
    default:
      throw new Error('Use: release-notes.mts notes | changelog');
  }
}

if (import.meta.main) {
  process.stdout.write(run());
}
