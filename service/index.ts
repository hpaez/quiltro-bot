import { Client } from 'discord.js';
import { config } from './helper/config';
import { commands } from './commands';
import { deployCommands } from './deploy-commands';

export const client = new Client({
  intents: ['Guilds', 'GuildMessages', 'DirectMessages'],
});

client.once('ready', () => {
  console.log('Discord bot is ready! 🤖');
  console.log(`${client.user?.tag} has logged in!`);
});

client.on('guildCreate', async (guild) => {
  await deployCommands({ guildId: guild.id });
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isCommand()) {
    return;
  }

  const { commandName } = interaction;

  const lowerCaseCommands: Record<string, any> = {};
  Object.entries(commands).forEach(([key, value]) => {
    const lowerCaseKey = key.toLowerCase();
    lowerCaseCommands[lowerCaseKey] = value;
  });

  if (lowerCaseCommands[commandName as keyof typeof lowerCaseCommands]) {
    lowerCaseCommands[commandName as keyof typeof lowerCaseCommands].execute(interaction);
  }
});

client.login(config.DISCORD_TOKEN);
