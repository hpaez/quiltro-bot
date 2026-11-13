import { stringOf } from '../helper/guards';
import { http } from '../helper/http';
import { cachedUpstream } from '../helper/upstream';
import type { SteamInput, SteamProfile } from './types/steamcommunity.types';
import { SteamInputKind } from './types/steamcommunity.types';

const BASE_URL = 'https://steamcommunity.com';
const CACHE_TTL_MS = 60 * 60_000;
const STEAM_ID = /^\d{17}$/;
const PROFILE_LINK = /steamcommunity\.com\/profiles\/(\d{17})/i;
const VANITY_LINK = /steamcommunity\.com\/id\/([^/?#\s]+)/i;
const VANITY = /^[\w-]{2,32}$/;

/**
 * Works out which Steam profile the user means.
 *
 * @param text - A SteamID64, a `steamcommunity.com/profiles/<id>` or `/id/<name>` link, or the custom name alone.
 * @returns How to look the profile up, or `undefined` when the text is none of those.
 */
export function parseSteamInput(text: string): SteamInput | undefined {
  const trimmed = text.trim();
  const id = STEAM_ID.test(trimmed) ? trimmed : PROFILE_LINK.exec(trimmed)?.[1];
  if (id) {
    return { kind: SteamInputKind.Id, value: id };
  }

  const vanity = VANITY_LINK.exec(trimmed)?.[1] ?? trimmed;
  return VANITY.test(vanity)
    ? { kind: SteamInputKind.Vanity, value: vanity }
    : undefined;
}

/**
 * Tells whether a text can only be a Steam profile (a SteamID64 or a link), and
 * not, for instance, a nickname of another site.
 *
 * @param text - What the user wrote.
 * @returns `true` for a SteamID64 or a steamcommunity.com link.
 */
export const isSteamReference = (text: string): boolean =>
  STEAM_ID.test(text.trim()) || /steamcommunity\.com\//i.test(text);

/**
 * Reads a tag of the XML of a profile, with or without CDATA.
 *
 * @param xml - The XML.
 * @param tag - Name of the tag.
 * @returns Its text, or `undefined` when it is missing or empty.
 */
function readTag(xml: string, tag: string): string | undefined {
  const match = new RegExp(
    `<${tag}>(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))</${tag}>`,
  ).exec(xml);
  return stringOf(match?.[1] ?? match?.[2])?.trim();
}

/**
 * Turns the XML of a profile into ours.
 *
 * @param xml - What `?xml=1` answers.
 * @returns The profile, or `undefined` when Steam says it does not exist.
 */
export function parseSteamProfile(xml: unknown): SteamProfile | undefined {
  if (typeof xml !== 'string') {
    throw new Error('unexpected Steam answer');
  }
  const id = readTag(xml, 'steamID64');
  if (!id) {
    if (xml.includes('<error>')) {
      return undefined;
    }
    throw new Error('unexpected Steam profile');
  }
  return {
    id,
    name: readTag(xml, 'steamID'),
    avatar: readTag(xml, 'avatarFull'),
    url: `${BASE_URL}/profiles/${id}`,
  };
}

/**
 * Finds a public Steam profile, by SteamID64 or by custom name. It reads the XML
 * version of the profile, which needs no API key.
 *
 * @param input - The profile, as the user wrote it.
 * @returns The profile, or `undefined` when Steam does not know it.
 * @throws {UpstreamError} When Steam fails.
 */
export const getSteamProfile = (
  input: SteamInput,
): Promise<SteamProfile | undefined> =>
  cachedUpstream(
    `steamcommunity:${input.kind}:${input.value.toLowerCase()}`,
    CACHE_TTL_MS,
    'Steam profile',
    '🛠️ Steam no me respondió al buscar el perfil. Prueba de nuevo en unos minutos.',
    async () => {
      const path =
        input.kind === SteamInputKind.Id
          ? `/profiles/${input.value}`
          : `/id/${encodeURIComponent(input.value)}`;
      const { data } = await http.get<unknown>(`${BASE_URL}${path}/`, {
        params: { xml: 1 },
      });
      return parseSteamProfile(data);
    },
  );
