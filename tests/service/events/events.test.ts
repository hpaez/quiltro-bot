import { Events } from 'discord.js';
import type { Client } from 'discord.js';
import { describe, expect, it, vi } from 'vitest';
import { forgetLeftGuilds } from '../../../service/business-logic/guild-data';
import { deployCommands } from '../../../service/deploy-commands';
import { event as interactionCreate } from '../../../service/events/interaction-create';
import { event as ready } from '../../../service/events/ready';
import { startHealthHeartbeat } from '../../../service/helper/health';
import { handleInteraction } from '../../../service/handle-interaction';
import { startJobs } from '../../../service/jobs';

vi.mock('../../../service/deploy-commands', () => ({
  deployCommands: vi.fn(() => Promise.resolve()),
}));
vi.mock('../../../service/jobs', () => ({ startJobs: vi.fn() }));
vi.mock('../../../service/business-logic/guild-data');
vi.mock('../../../service/helper/health', () => ({
  startHealthHeartbeat: vi.fn(),
}));
vi.mock('../../../service/helper/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

describe('interactionCreate', () => {
  it('[SUCCESS] hands every interaction to the dispatcher', () => {
    expect(interactionCreate.name).toBe(Events.InteractionCreate);
    expect(interactionCreate.once).toBeUndefined();
    expect(interactionCreate.execute).toBe(handleInteraction);
  });
});

describe('ready', () => {
  const clientWith = (guildIds: string[]): Client =>
    ({
      user: { tag: 'Quiltro#0001' },
      guilds: { cache: new Map(guildIds.map(id => [id, {}])) },
    }) as unknown as Client<true>;

  it('[SUCCESS] runs only once, when the client connects', () => {
    expect(ready.name).toBe(Events.ClientReady);
    expect(ready.once).toBe(true);
  });

  it('[SUCCESS] starts the heartbeat that the Docker healthcheck reads', () => {
    const client = clientWith([]);

    ready.execute(client as Client<true>);

    expect(startHealthHeartbeat).toHaveBeenCalledWith(client);
  });

  it('[SUCCESS] starts the jobs of the background', () => {
    const client = clientWith([]);

    ready.execute(client as Client<true>);

    expect(startJobs).toHaveBeenCalledWith(client);
  });

  it('[SUCCESS] updates the slash commands, telling which servers the bot is in', () => {
    ready.execute(clientWith(['1', '2']) as Client<true>);

    expect(deployCommands).toHaveBeenCalledWith(['1', '2']);
  });

  it('[SUCCESS] forgets the servers that removed the bot while it was offline', () => {
    ready.execute(clientWith(['1', '2']) as Client<true>);

    expect(forgetLeftGuilds).toHaveBeenCalledWith(['1', '2']);
  });
});
