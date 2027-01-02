# Contributing

Pull requests and merges run no GitHub Actions. The checks run on your computer through git hooks, and all of them run again in the deploy, before publishing.

## Setup

```bash
npm ci
```

That installs the dependencies and turns on the git hooks ([husky](https://typicode.github.io/husky)). It works the same on Windows, macOS and Linux. If you cloned the repo before the hooks existed, run it once more.

| Hook | What it does |
| --- | --- |
| `pre-commit` | Formats the staged files with `bun fmt` |
| `pre-push` | Lint, typecheck, tests and audit of the production dependencies |

The audit only warns in `pre-push`, because a new vulnerability can appear without any change of yours. It does stop the deploy.

`git push --no-verify` skips the hook. The deploy still catches the problem, but then it stops the release for everyone.

Tests, lint, type check and formatting run with [Bun](https://bun.com), which `npm ci` installs as a development dependency. The settings are in `bunfig.toml`; `bun fmt` reads `.prettierrc`.

Vitest runs only `npm run test:coverage`, because Bun cannot enforce branch or statement coverage. The tests import from `vitest`, which `bun test` understands, so keep them that way.

## Branches and lanes

- **A small change** goes in one pull request, straight to `main`.
- **A topic that needs several pull requests** gets a lane: create `lane/<topic>` from `main`, send its pull requests there, and open one from the lane to `main` when it is ready.

Lanes are merged with squash and deleted. Start a new one for the next topic instead of reusing it.

Pull requests merged from the GitHub website, such as the ones of Dependabot, never go through the hooks. To check one before merging it, run `git fetch origin pull/<number>/head`, `git switch --detach FETCH_HEAD`, `npm ci` and `mise run check`.

Write titles as [conventional commits](https://www.conventionalcommits.org) (`feat: …`, `fix(music): …`), because they become the release notes. In the pull request of a lane, keep the list of commits GitHub proposes when merging: the notes take each change from it.

## Feature flags

Whatever is in `main` is published with the next deploy. If something unfinished has to be merged, turn it off:

- **A whole command:** add `export const flag = '<name>';` to its file. Discord does not see the command while the flag is off.
- **A part of a command:** wrap it in `if (isFeatureEnabled('<name>')) { … }`, from `service/helper/feature-flags.ts`.

To try it, add the name to `FEATURE_FLAGS` in your `.env` (separated by commas). Production never sets that variable. When the feature is finished, delete its flag from the code.

## Releases

Nothing is published on its own. When `main` has something worth publishing, open **Actions → Deploy to VPS → Run workflow**, or run `gh workflow run deploy.yml`. One deploy publishes everything merged since the last one.

1. It ends if nothing that reaches the bot changed since the last release. Documentation, tests and editor settings do not count.
2. It runs every check, builds the image and publishes it. The VPS picks it up within a few minutes; the workflow does not know whether it started there.
3. It publishes the release, named after the date (`v2027.1.8`), and opens a pull request that copies the same notes to `CHANGELOG.md`. Merge it when you can: if it waits, the next release is added to it.

The workflow has these options:

| Option | Use it to |
| --- | --- |
| None | Publish what is in `main` |
| `dry_run` | Run the checks, build the image and see the notes without publishing (also from a lane) |
| `force` | Publish the image again without changes |
| `skip_audit` | Publish even when the audit fails and there is no fix yet |

To correct the notes, edit the release: `CHANGELOG.md` is written again from the releases every time.
