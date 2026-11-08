import { getGif } from '../integrations/giphy';
import type { PingEmbedData } from './types/ping.types';

/** A funny answer and what to search on Giphy to go with it. */
interface PingReply {
  text: string;
  gifTag: string;
}

/** Chance (0 to 1) that a reply comes with a gif. */
const GIF_CHANCE = 0.8;

const FALLBACK_REPLY: PingReply = { text: 'Pong!', gifTag: 'ping pong' };

/**
 * Dark and crude Chilean humor: this bot is private, for a server of friends.
 * `gifTag` is what Giphy is asked for, so it should show the joke itself.
 */
const PING_REPLIES: readonly PingReply[] = [
  { text: 'Pong! chupenla hijos del pico mio', gifTag: 'middle finger' },
  {
    text: 'Pong! Aquí, vivo, a diferencia de tus ahorros en la AFP.',
    gifTag: 'empty wallet moths',
  },
  {
    text: 'Pong! Tengo más disponibilidad que tu papá, y eso que dijo que iba a comprar cigarros.',
    gifTag: 'waiting for dad',
  },
  {
    text: 'Pong! Más estable que Chile en un terremoto: todos corriendo y nadie sabe qué hacer.',
    gifTag: 'earthquake panic',
  },
  {
    text: 'Pong! Respondí antes de que se te acabara el sueldo mínimo. O sea, el día 3.',
    gifTag: 'broke no money',
  },
  {
    text: 'Pong! Más rápido que la urgencia de un hospital público: ahí te mueres esperando.',
    gifTag: 'skeleton waiting room',
  },
  {
    text: 'Pong! Funciono mejor que tu plan de ir al gimnasio en marzo.',
    gifTag: 'gym fail',
  },
  {
    text: 'Pong! Aquí estoy, como las deudas del CAE: siempre presente y nunca te sueltan.',
    gifTag: 'debt collector',
  },
  {
    text: 'Pong! Más apretado que el metro en hora punta: sin aire y con ganas de morir.',
    gifTag: 'crowded subway',
  },
  {
    text: 'Pong! Más rápido que tú arrancando del carrete cuando llega la cuenta.',
    gifTag: 'running away',
  },
  {
    text: 'Pong! Soy más confiable que tu ex, pero bajo eso es el mínimo, weón.',
    gifTag: 'toxic ex',
  },
  {
    text: 'Pong! Tu aguinaldo de Fiestas Patrias duró menos que mi ping.',
    gifTag: 'money gone',
  },
  {
    text: 'Pong! Ya po, qué querís ahora, si tu mamá me dijo que andabas ocupado.',
    gifTag: 'your mom',
  },
  {
    text: 'Pong! Más muerto por dentro que un lunes a las 8 de la mañana, pero igual respondo.',
    gifTag: 'zombie monday morning',
  },
  {
    text: 'Pong! Aquí sigo, como los hoyos de Santiago: nadie me arregla y todos me esquivan.',
    gifTag: 'pothole',
  },
  {
    text: 'Pong! Ni el SII te cobra con tanta ganas como yo te respondo.',
    gifTag: 'taxes',
  },
  {
    text: 'Pong! ¿Te sientes solo? Normal, ni tu familia te llama. Yo al menos te respondo.',
    gifTag: 'lonely',
  },
  {
    text: 'Pong! Más despierto que el vecino que a las 3 de la mañana decide taladrar.',
    gifTag: 'drilling neighbor',
  },
  {
    text: 'Pong! Más rápido que el pololo de tu polola saliendo por la ventana.',
    gifTag: 'jumping out window',
  },
  {
    text: 'Pong! Estoy vivo, tranquilo, no como el abuelo cuando le dijeron que no tenía pensión.',
    gifTag: 'grandpa dead',
  },
];

/**
 * Picks the answer to a ping: a random joke with the latency and, most of the
 * time, a gif about it. The gif is only decoration, so if Giphy fails
 * the answer goes without it.
 *
 * @param latencyMs - Milliseconds the bot took to answer.
 * @returns The text and the optional gif for the embed.
 */
export async function getPingReply(latencyMs: number): Promise<PingEmbedData> {
  const reply =
    PING_REPLIES[Math.floor(Math.random() * PING_REPLIES.length)] ??
    FALLBACK_REPLY;
  const text = `${reply.text} (${latencyMs} ms)`;

  if (Math.random() >= GIF_CHANCE) return { text };

  try {
    return { text, gif: await getGif(reply.gifTag) };
  } catch {
    return { text };
  }
}
