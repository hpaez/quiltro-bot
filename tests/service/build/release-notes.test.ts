import { describe, expect, it } from 'vitest';
import {
  addPublished,
  renderChangelog,
  renderNotes,
} from '../../../service/build/release-notes.mjs';

describe('renderNotes', () => {
  it('[ERROR] has no notes when only the changelog changed', () => {
    expect(renderNotes(['chore(release): update CHANGELOG.md (#9)'])).toBe('');
  });

  it('[ERROR] keeps a title that does not follow the convention', () => {
    expect(renderNotes(['Refactor language handling (#99)'])).toBe(
      '### Other changes\n\n- Refactor language handling (#99)',
    );
  });

  it('[SUCCESS] groups the changes by kind', () => {
    const notes = renderNotes([
      'chore(deps): bump zod (#4)\n\nSigned-off-by: someone',
      'fix(music): keep the volume (#3)',
      'feat!: add /plate (#2)',
    ]);

    expect(notes).toBe(
      [
        '### Features\n\n- add /plate (#2)',
        '### Fixes\n\n- **music:** keep the volume (#3)',
        '### Other changes\n\n- **deps:** bump zod (#4)',
      ].join('\n\n'),
    );
  });

  it('[SUCCESS] lists the pull requests of a lane instead of its title', () => {
    const notes = renderNotes([
      'feat: lane of plates (#8)\n\n* feat: search a plate (#6)\n\n* fix: read old plates (#7)\n\n* wip',
    ]);

    expect(notes).toBe(
      '### Features\n\n- search a plate (#6)\n\n### Fixes\n\n- read old plates (#7)',
    );
  });
});

describe('renderChangelog', () => {
  it('[ERROR] leaves out drafts and accepts a release without notes', () => {
    const changelog = renderChangelog([
      { tag_name: 'v2027.1.8', body: 'Draft', draft: true },
      { tag_name: 'v2027.1.1', body: null, draft: false },
    ]);

    expect(changelog).not.toContain('v2027.1.8');
    expect(changelog.endsWith('## v2027.1.1\n')).toBe(true);
  });

  it('[SUCCESS] copies the notes of every release', () => {
    const changelog = renderChangelog([
      { tag_name: 'v2027.1.8', body: '- Second\r\n- Third', draft: false },
      { tag_name: 'v2027.1.1', body: '- First', draft: false },
    ]);

    expect(changelog.startsWith('# Changelog\n')).toBe(true);
    expect(changelog).toContain(
      '## v2027.1.8\n\n- Second\n- Third\n\n## v2027.1.1\n\n- First\n',
    );
  });
});

describe('addPublished', () => {
  const published = { tag_name: 'v2027.1.8', body: '- New', draft: false };
  const older = { tag_name: 'v2027.1.1', body: '- First', draft: false };

  it('[ERROR] adds the new release when the list does not bring it yet', () => {
    expect(addPublished({ releases: [older], published })).toEqual([
      published,
      older,
    ]);
  });

  it('[SUCCESS] keeps the listed release, without repeating it', () => {
    const edited = { ...published, body: '- Edited' };

    expect(addPublished({ releases: [edited, older], published })).toEqual([
      edited,
      older,
    ]);
  });
});
