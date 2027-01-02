<div align="center">

# 🤖 Quiltro

**A multipurpose Discord bot, in English and Spanish**

Music, game stats, Chilean utilities and IT tools, all from slash commands.

[**Add Quiltro to your server**](https://quiltro.app) · [Terms of Service](https://quiltro.app/terms-of-service) · [Privacy Policy](https://quiltro.app/privacy-policy)

[![Deploy](https://github.com/hpaez/quiltro-bot/actions/workflows/deploy.yml/badge.svg)](https://github.com/hpaez/quiltro-bot/actions/workflows/deploy.yml)
![Node.js](https://img.shields.io/badge/node-%3E%3D26.13-339933?logo=node.js&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![discord.js](https://img.shields.io/badge/discord.js-v14-5865F2?logo=discord&logoColor=white)
![Lavalink](https://img.shields.io/badge/Lavalink-v4-FF5555)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE.md)

[Features](#-features) •
[Commands](#-commands) •
[Getting started](#-getting-started) •
[Configuration](#%EF%B8%8F-configuration) •
[Deployment](#-deployment) •
[Development](#-development)

</div>

---

## ✨ Features

- 🎵 **Music** — YouTube, Spotify and SoundCloud through Lavalink, with search autocomplete, interactive player panel, filters, lyrics, history, saved playlists, DJ role, vote skip and SponsorBlock.
- 🎮 **Games** — Valorant, CS2 (Premier and FACEIT), World of Warcraft (retail and Forever), Battlefield (3, 4, 1, V and 6), Black Desert Online SA and the Helldivers 2 galactic war.
- 🛒 **Deals** — Steam discounts, Steam store lookups, Epic Games free games (with automatic announcements) and the cheapest prices in Chilean stores.
- 🇨🇱 **Chile** — UF, UTM and dollar with a currency converter, fuel prices by commune, earthquakes (CSN or USGS), shipment tracking, bip! card balance and the Teletón counter.
- 🛠️ **IT tools** — domain lookup (RDAP, DNS, TLS), status of popular services, stocks, crypto and card BIN lookups.
- 🌐 **English and Spanish** — each server picks the language with `/config`, command names stay in English, descriptions follow each user's Discord language, and every error comes with a gif.
- 🧹 **Leaves no trace** — when a server removes Quiltro, its settings, song history and subscriptions are deleted, also if it happened while the bot was offline.

## 📜 Commands

### 🎵 Music

| Command | Description |
| --- | --- |
| `/music play <query>` | Play a song or playlist from YouTube, Spotify or SoundCloud, or search one by name |
| `/music pause` · `/music resume` | Pause and resume the music |
| `/music skip` · `/music previous` | Skip the current song or go back to the previous one |
| `/music stop` · `/music leave` | Stop the music and clear the queue, or leave the voice channel |
| `/music queue [page]` | Show the queue (10 songs per page) |
| `/music nowplaying` | Show the song that is playing |
| `/music volume <level>` | Change the volume (1 to 100) |
| `/music loop <mode>` | Repeat nothing, the song or the queue |
| `/music shuffle` | Shuffle the queue |
| `/music remove <position>` | Remove a song from the queue |
| `/music seek <time>` | Jump to a time (`1:30`, `90` or `1m30s`) |
| `/music history` | Show the songs played recently |
| `/music lyrics [song]` | Show the lyrics of the current song or any other |
| `/music filter <effect>` | Bass boost, nightcore, vaporwave, 8D audio or karaoke |
| `/music setup` | DJ role, vote skip and SponsorBlock *(Manage Server)* |
| `/playlist save\|load\|list\|show\|delete` | Save the queue as a personal playlist and play it again later |

### 🎮 Games

| Command | Description |
| --- | --- |
| `/valorant <Name#TAG>` | Rank, peak rank, level, win rate and region of a player |
| `/cs2 <source> <player>` | Premier rating (Leetify) or FACEIT level and stats |
| `/wow <version> <character> [realm] [region]` | World of Warcraft character: level, gear, Mythic+ and raids |
| `/battlefield [search] [type] [game]` | Player stats, servers, platoons, BFBan check and players online |
| `/blackdesert <search> [type]` | Search Black Desert Online SA families, characters and guilds |
| `/helldivers [action]` | Major Orders, busiest campaigns and the Democracy Space Station |

### 🛒 Deals and entertainment

| Command | Description |
| --- | --- |
| `/deals [price]` | Best Steam discounts right now (CheapShark) |
| `/steam <game>` | Price, genres, developer and publisher of a Steam game |
| `/freegames [action] [channel]` | Epic Games free games, and announce new ones in a channel |
| `/justwatch <title>` | Details of a movie or series and where to watch it in Chile |
| `/solotodo <product>` | Cheapest price of a product in Chilean stores |

### 🇨🇱 Chile

| Command | Description |
| --- | --- |
| `/rates [amount] [from] [to]` | Economic indicators and a CLP, USD, EUR, UF and UTM converter |
| `/fuel <commune>` | The 3 cheapest gas stations for 93, 95, 97, diesel and kerosene |
| `/earthquake [source] [min_magnitude]` | The 5 latest earthquakes from the USGS or the CSN |
| `/tracking <code>` | Follow a shipment (Blue Express for now) |
| `/bip <number>` | Balance of a bip! card (only you see the answer) |
| `/teleton` | How much the Teletón has raised and how close it is to the goal |
| `/weather <city>` | Today's temperature, wind, chance of rain and UV index |
| `/airquality <city>` | Air quality of a city (Open-Meteo) |

### 🛠️ Utilities

| Command | Description |
| --- | --- |
| `/status [service]` | Whether Claude, OpenAI, Discord, GitHub, Cloudflare, AWS, Steam and others are up |
| `/domain <name>` | Registry, DNS records and TLS certificate of a domain |
| `/stock <ticker>` | Price of a stock, fund or index, Chilean or international |
| `/crypto <symbol>` | Price and changes of a cryptocurrency, in dollars and pesos |
| `/card bin\|bank\|test` | BIN lookup, BINs of a Chilean bank and official test cards (Transbank, Stripe) |
| `/poll <question> <answers…>` | Create a poll, with optional duration and multiple answers |
| `/config [language]` | Settings of the server; empty, it shows them. `language`: English (default) or Español |
| `/ping` | Check that Quiltro is alive: a joke, the latency and sometimes a gif |

## 🧱 Tech stack

| | |
| --- | --- |
| **Runtime** | Node.js 26 · TypeScript · ESM sources bundled with [tsdown](https://tsdown.dev) |
| **Discord** | [discord.js](https://discord.js.org) v14 |
| **Music** | [Lavalink](https://lavalink.dev) v4 + [lavalink-client](https://github.com/Tomato6966/lavalink-client), YouTube plugin |
| **Data** | SQLite (guild config, playlists, feeds) with daily backups |
| **Validation** | [Zod](https://zod.dev) for every external API response |
| **Logging** | [pino](https://getpino.io) |
| **Images** | [sharp](https://sharp.pixelplumbing.com) and [resvg](https://github.com/yisibl/resvg-js) for emojis and embeds |
| **Tests** | [bun test](https://bun.com/docs/test); [Vitest](https://vitest.dev) for the coverage minimums |
| **Tooling** | Bun (lint, format, type check), [mise](https://mise.jdx.dev), Dependabot |
| **Hosting** | Docker on a Vultr VPS that pulls the images GitHub Actions publishes to GHCR |

## 🚀 Getting started

### Prerequisites

- [Node.js](https://nodejs.org) 26.13 or newer (or [mise](https://mise.jdx.dev), which installs the pinned version)
- [Docker](https://www.docker.com) to run Lavalink (needed only for music)
- A Discord application with a bot token ([Discord Developer Portal](https://discord.com/developers/applications))

### Installation

```bash
git clone https://github.com/hpaez/quiltro-bot.git
cd quiltro-bot
npm ci
cp .env.example .env
```

Fill in the `<NAME>` placeholders in `.env` (see [Configuration](#%EF%B8%8F-configuration)), then:

```bash
docker compose up -d lavalink
npm run deploy
npm run dev
```

`npm run deploy` registers the slash commands in every server the bot is in; run it again whenever a command changes.

To run the bot and Lavalink together in Docker instead:

```bash
docker compose up -d --build
```

## ⚙️ Configuration

All the configuration lives in `.env`. Only the Discord variables are required: commands whose API key is missing are simply unavailable.

| Variable | Required | Description |
| --- | :---: | --- |
| `DISCORD_TOKEN` | ✅ | Bot token |
| `DISCORD_CLIENT_ID` | ✅ | Application ID |
| `LOG_LEVEL` | | pino log level (`info` by default) |
| `FEATURE_FLAGS` | | Unfinished features to turn on, separated by commas (none by default; see [CONTRIBUTING.md](CONTRIBUTING.md#feature-flags)) |
| `DATABASE_PATH` | | SQLite file (`data/quiltro.db`) |
| `BACKUP_DIR` · `BACKUP_KEEP` | | Backup folder and how many backups to keep (`data/backups`, `7`) |
| `LAVALINK_PASSWORD` | 🎵 | Lavalink password (required with Docker) |
| `LAVALINK_HOST` · `LAVALINK_PORT` | 🎵 | Lavalink address (`localhost:2333`) |
| `MUSIC_IDLE_MINUTES` | 🎵 | Minutes before leaving an idle voice channel (`5`) |
| `SPOTIFY_CLIENT_ID` · `SPOTIFY_CLIENT_SECRET` | 🎵 | Spotify links and playlists |
| `YOUTUBE_REFRESH_TOKEN` | 🎵 | YouTube plugin OAuth token |
| `HENRIKDEV_API_KEY` | 🎮 | `/valorant` |
| `BATTLENET_CLIENT_ID` · `BATTLENET_CLIENT_SECRET` | 🎮 | `/wow` |
| `FACEIT_API_KEY` · `LEETIFY_API_KEY` | 🎮 | `/cs2` |
| `GIPHY_API_KEY` | | Gifs in error messages and `/ping` |

## 📦 Deployment

The **Deploy to VPS** workflow runs only on demand, from the **Actions** tab or with `gh workflow run deploy.yml`. It ends there when nothing that reaches the bot changed since the last release. Pull requests and merges run no workflow; see [CONTRIBUTING.md](CONTRIBUTING.md) for the whole flow.

1. **Checks** — generated lists, lint, format check, typecheck, tests with coverage, build, dependency audit, gitleaks, actionlint and zizmor. Nothing is published when one fails.
2. **Build** — the Docker image is pushed to `ghcr.io/hpaez/quiltro-bot`, tagged with the commit SHA and `latest`.
3. **Release** — it publishes a GitHub release and opens a pull request that copies the same notes to `CHANGELOG.md`.
4. **Deploy** — GitHub never logs in to the server. A systemd timer on the VPS runs [deploy/update.sh](deploy/update.sh) every two minutes as the `deploy` user: when there is a new image, it takes `docker-compose.prod.yml` and the Lavalink config out of it and restarts the containers, waiting for them to be healthy. Then it deletes the images of older deploys, keeping the current one and the one before it for a rollback.

In production both containers run without Linux capabilities and with `no-new-privileges`, and the bot's filesystem is read-only except for its data volume and `/tmp`.

The bot has no HTTP server: it writes a heartbeat file every 30 seconds and the Docker health check fails when it is older than 90 seconds.

The workflow needs no secrets of its own. The variables of the table above live in `/opt/apps/quiltro-bot/.env` on the server; after changing one, run `sudo rm /opt/apps/quiltro-bot/.attempted && sudo systemctl start quiltro-bot-update` there.

A failed deploy is not retried and does not show in GitHub. Read it on the server with `journalctl -u quiltro-bot-update`.

### Setting up the server

The `deploy` user needs to be in the `docker` group, own `/opt/apps/quiltro-bot` and have the `.env` there. The image must be public, or the user must have run `docker login ghcr.io` with a token that can read packages. Once an image has been published, run:

```bash
base=https://raw.githubusercontent.com/hpaez/quiltro-bot/main/deploy
curl -fsSLO "$base/update.sh" -O "$base/quiltro-bot-update.service" -O "$base/quiltro-bot-update.timer"
sudo install -o deploy -g deploy -m 755 update.sh /opt/apps/quiltro-bot/update.sh
sudo install -m 644 quiltro-bot-update.service quiltro-bot-update.timer /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl start quiltro-bot-update.service
sudo systemctl enable --now quiltro-bot-update.timer
```

Changes to the files in `deploy/` do not reach the server by themselves: run those commands again.

The checks include [gitleaks](https://github.com/gitleaks/gitleaks) over the whole history (with a rule for Discord bot tokens in `.gitleaks.toml`), [actionlint](https://github.com/rhysd/actionlint) and [zizmor](https://docs.zizmor.sh) over the workflows. The binaries are checked against their SHA-256 before running.

## 🧑‍💻 Development

| npm script | mise task | Description |
| --- | --- | --- |
| `npm run dev` | `mise run dev` | Start the bot in watch mode with pretty logs |
| `npm run build` | `mise run build` | Bundle the bot into `dist/` |
| `npm run deploy` | `mise run deploy-commands` | Register the slash commands with Discord |
| `npm run generate` | `mise run generate` | Regenerate the command and event registries (commit the result) |
| `npm run typecheck` | `mise run typecheck` | Type-check the sources and the tests |
| `npm run lint` | `mise run lint` | Lint with `bun lint` |
| `npm run prettify` | — | Format the code with `bun fmt` |
| `npm test` | `mise run test` | Run the tests once |
| `npm run test:coverage` | `mise run coverage` | Run the tests and check the coverage minimums |
| — | `mise run check` | Everything the deploy checks, except the audits |

### Project structure

```
quiltro-bot/
├── .github/workflows/     # On-demand publication of the image
├── deploy/                # Script and timer that deploy it on the VPS
├── assets/                # Images that become emojis of the bot
├── lavalink/              # Lavalink configuration
├── service/
│   ├── build/             # Generator of the command and event registries
│   ├── business-logic/    # What each feature does, independent of Discord
│   ├── commands/          # One file per slash command
│   │   ├── embeds/        # Embed builders
│   │   └── shared/        # Buttons, panels and helpers shared by commands
│   ├── database/          # SQLite connection, migrations, stores and backups
│   ├── events/            # Discord event handlers
│   ├── helper/            # Config, logger, HTTP, cache, scheduler…
│   ├── i18n/              # Languages: catalogs of texts and command translations
│   ├── integrations/      # One file per external API
│   ├── deploy.ts          # Slash command registration
│   ├── jobs.ts            # Scheduled jobs (free games announcements)
│   └── index.ts           # Entry point
├── tests/                 # Tests, mirroring service/
├── docker-compose.yml     # Local bot + Lavalink
└── docker-compose.prod.yml
```

### Adding a command

1. Create `service/commands/<name>.ts` with the slash command builder and its handler.
2. Put the API calls in `service/integrations/<api>.ts` and the logic in `service/business-logic/<name>.ts`, with their types in the `types/` folders.
3. Run `npm run generate` to add it to the registry, add its tests under `tests/service/`, and run `npm run deploy` to register it with Discord.
4. Write every text the user reads in the catalogs (see below) and translate its description in `service/i18n/commands/`.

### Languages

Each server picks the language Quiltro answers in with `/config language:<language>` (English until it does; in a private chat, the language of the user's Discord). Command and option names stay in English everywhere; their descriptions and choices show in the language of each user's Discord.

- `service/i18n/locales/en.ts` is the source catalog and decides the keys; `es-419.ts` (Spanish, shown as `Español`) must have every key (the compiler checks it). A server that had stored `es-ES` reads as Spanish. Spanish command texts are registered for both Discord locales, `es-419` and `es-ES`.
- In code, use `t({ id: 'fuel.title', params: { commune } })`. Placeholders are `{name}`; a text with `one`/`other` forms picks one from `params.count`. Numbers, money and dates already follow the language (`helper/money.ts`, `helper/price.ts`, `helper/date.ts`).
- Slash command descriptions are written in English in the builder; their translations live in `service/i18n/commands/<language>.ts` by path (`fuel.commune`, `music.play.query`, `wow.region.choice.us`).
- In tests, `useLanguage(Language.Spanish)` from `tests/support/i18n.ts` runs a file in a language, and `t({ id, language })` gives the expected text. `tests/service/i18n/` checks that every catalog has the same keys and placeholders and that every command is translated.

## 🙏 Credits

Quiltro is built on these free APIs and services: [HenrikDev](https://docs.henrikdev.xyz), [valorant-api.com](https://valorant-api.com), [Leetify](https://leetify.com), [FACEIT](https://developers.faceit.com), [Battle.net](https://develop.battle.net), [Raider.IO](https://raider.io), [gametools.network](https://gametools.network), [Helldivers 2 API](https://github.com/helldivers-2/api), [CheapShark](https://www.cheapshark.com), [Steam](https://store.steampowered.com), [Epic Games](https://store.epicgames.com), [JustWatch](https://www.justwatch.com), [SoloTodo](https://www.solotodo.cl), [mindicador.cl](https://mindicador.cl), [Bencina en Línea](https://www.bencinaenlinea.cl), [USGS](https://earthquake.usgs.gov), [CSN](https://www.sismologia.cl), [Open-Meteo](https://open-meteo.com), [OpenStreetMap](https://www.openstreetmap.org), [CoinMarketCap](https://coinmarketcap.com), [Yahoo Finance](https://finance.yahoo.com), [LRCLIB](https://lrclib.net) and [Giphy](https://giphy.com).

## 📄 License

[MIT](LICENSE.md) © Hugo Páez
