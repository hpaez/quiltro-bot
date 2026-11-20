import { getCatalog, t } from '../i18n/i18n';
import { getGif } from '../integrations/giphy';
import type { PingEmbedData, PingReply } from './types/ping.types';

const GIF_CHANCE = 0.8;

/**
 * Picks the answer to a ping: a random joke with the latency and, most of the
 * time, a gif about it. The gif is only decoration, so if Giphy fails
 * the answer goes without it.
 *
 * @param latencyMs - Milliseconds the bot took to answer.
 * @returns The text and the optional gif for the embed.
 */
export async function getPingReply(latencyMs: number): Promise<PingEmbedData> {
  const { replies, fallback } = getCatalog().ping;
  const reply: PingReply =
    replies[Math.floor(Math.random() * replies.length)] ?? fallback;
  const text = t({
    id: 'ping.latency',
    params: { text: reply.text, latency: latencyMs },
  });

  if (Math.random() >= GIF_CHANCE) {
    return { text };
  }

  try {
    return { text, gif: await getGif(reply.gifTag) };
  } catch {
    return { text };
  }
}
