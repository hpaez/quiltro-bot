import type { StatusService } from './types';

/** Services `/status` can check; the command options are built from this list. */
export const STATUS_SERVICES: readonly StatusService[] = [
  {
    id: 'claude',
    name: 'Claude',
    emoji: '🤖',
    pageUrl: 'https://status.claude.com',
    source: {
      kind: 'statuspage',
      apiUrl: 'https://status.anthropic.com/api/v2',
    },
  },
  {
    id: 'openai',
    name: 'OpenAI (ChatGPT)',
    emoji: '🧠',
    pageUrl: 'https://status.openai.com',
    source: { kind: 'statuspage', apiUrl: 'https://status.openai.com/api/v2' },
  },
  {
    id: 'discord',
    name: 'Discord',
    emoji: '💬',
    pageUrl: 'https://discordstatus.com',
    source: { kind: 'statuspage', apiUrl: 'https://discordstatus.com/api/v2' },
  },
  {
    id: 'github',
    name: 'GitHub',
    emoji: '🐙',
    pageUrl: 'https://www.githubstatus.com',
    source: {
      kind: 'statuspage',
      apiUrl: 'https://www.githubstatus.com/api/v2',
    },
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    emoji: '☁️',
    pageUrl: 'https://www.cloudflarestatus.com',
    source: {
      kind: 'statuspage',
      apiUrl: 'https://www.cloudflarestatus.com/api/v2',
    },
  },
  {
    id: 'vercel',
    name: 'Vercel',
    emoji: '▲',
    pageUrl: 'https://www.vercel-status.com',
    source: {
      kind: 'statuspage',
      apiUrl: 'https://www.vercel-status.com/api/v2',
    },
  },
  {
    id: 'netlify',
    name: 'Netlify',
    emoji: '🌐',
    pageUrl: 'https://www.netlifystatus.com',
    source: {
      kind: 'statuspage',
      apiUrl: 'https://www.netlifystatus.com/api/v2',
    },
  },
  {
    id: 'npm',
    name: 'npm',
    emoji: '📦',
    pageUrl: 'https://status.npmjs.org',
    source: { kind: 'statuspage', apiUrl: 'https://status.npmjs.org/api/v2' },
  },
  {
    id: 'bitbucket',
    name: 'Bitbucket',
    emoji: '🪣',
    pageUrl: 'https://bitbucket.status.atlassian.com',
    source: {
      kind: 'statuspage',
      apiUrl: 'https://bqlf8qjztdtr.statuspage.io/api/v2',
    },
  },
  {
    id: 'steam',
    name: 'Steam',
    emoji: '🎮',
    pageUrl: 'https://steamstat.us',
    source: { kind: 'probe', url: 'https://store.steampowered.com/' },
  },
  {
    id: 'aws',
    name: 'AWS',
    emoji: '🟧',
    pageUrl: 'https://health.aws.amazon.com/health/status',
    source: { kind: 'probe', url: 'https://aws.amazon.com/' },
  },
  {
    id: 'google',
    name: 'Google',
    emoji: '🔎',
    pageUrl: 'https://www.google.com/appsstatus/dashboard/',
    source: { kind: 'probe', url: 'https://www.google.com/generate_204' },
  },
  {
    id: 'facebook',
    name: 'Facebook',
    emoji: '👍',
    pageUrl: 'https://metastatus.com',
    source: { kind: 'probe', url: 'https://www.facebook.com/' },
  },
];
