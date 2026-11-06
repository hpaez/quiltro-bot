import { existsSync } from 'node:fs';

// Docker and CI inject the variables directly, so the .env file is optional.
if (existsSync('.env')) process.loadEnvFile();

const {
  DISCORD_TOKEN,
  DISCORD_CLIENT_ID,
  ACCUWEATHER_API_KEY,
  HENRIKDEV_API_KEY,
  GIPHY_API_KEY,
} = process.env;

if (!DISCORD_TOKEN || !DISCORD_CLIENT_ID) {
  throw new Error('Missing environment variables');
}

export const config = {
  DISCORD_TOKEN,
  DISCORD_CLIENT_ID,
  ACCUWEATHER_API_KEY,
  HENRIKDEV_API_KEY,
  GIPHY_API_KEY,
};
