/** Black Desert Online territories and where to find their emblem. */

/** A territory a guild can occupy through siege war. */
export interface Territory {
  /** Short name used for the emblem file and the emoji (`valencia` → `valencia.jpg`). */
  slug: string;
  /** Texts that identify it in the site's occupation field (lowercase, no accents or symbols). */
  keywords: readonly string[];
  /** Where the emblem can be downloaded from; `undefined` when no source is known yet. */
  emblemUrl?: string;
}

const WIKI_IMAGES = 'https://static.wikia.nocookie.net/blackdesert/images';

/**
 * Territories in the order of the game. Seven emblems come from the fan wiki;
 * the newer territories have none there, so their image has to be added by hand
 * to `assets/territories/<slug>.png` (or `.jpg` / `.webp`).
 */
export const TERRITORIES: readonly Territory[] = [
  {
    slug: 'balenos',
    keywords: ['balenos'],
    emblemUrl: `${WIKI_IMAGES}/0/05/Balenos_symbol.jpg`,
  },
  {
    slug: 'serendia',
    keywords: ['serendia'],
    emblemUrl: `${WIKI_IMAGES}/e/e3/Serendia_symbol.jpg`,
  },
  {
    slug: 'calpheon',
    keywords: ['calpheon'],
    emblemUrl: `${WIKI_IMAGES}/3/33/Calpheon_symbol.jpg`,
  },
  {
    slug: 'mediah',
    keywords: ['mediah'],
    emblemUrl: `${WIKI_IMAGES}/6/61/Mediah_symbol.jpg`,
  },
  {
    slug: 'valencia',
    keywords: ['valencia'],
    emblemUrl: `${WIKI_IMAGES}/4/4a/Valencia_symbol.jpg`,
  },
  {
    slug: 'kamasylvia',
    keywords: ['kamasylvia'],
    emblemUrl: `${WIKI_IMAGES}/4/4b/Kama_symbol03.jpg`,
  },
  {
    slug: 'drieghan',
    keywords: ['drieghan'],
    emblemUrl: `${WIKI_IMAGES}/b/ba/Drieghan_symbol.jpg`,
  },
  { slug: 'odyllita', keywords: ['odyllita', 'odylita'] },
  { slug: 'ulukita', keywords: ['ulukita'] },
  // Exterior and interior Edania share one emblem.
  { slug: 'edania', keywords: ['edania'] },
  {
    slug: 'eternal_winter',
    keywords: ['inviernosinfin', 'eternalwinter', 'invierno'],
  },
  {
    slug: 'morning_light',
    keywords: ['albaradiante', 'morninglight', 'alba'],
  },
];

/**
 * Lowercases a text and removes accents, spaces and symbols, so that
 * `O'dyllita` and `Montaña del Invierno Sin Fin` can be compared with keywords.
 *
 * @param text - Text as the site writes it.
 * @returns Only lowercase letters and digits.
 */
const normalize = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/**
 * Finds the territory an occupation text refers to.
 *
 * @param occupation - Text of the site's `Estado de ocupación` field.
 * @returns The territory, or `undefined` when it is not a known one.
 */
export const findTerritory = (occupation: string): Territory | undefined => {
  const text = normalize(occupation);
  return TERRITORIES.find(territory =>
    territory.keywords.some(keyword => text.includes(keyword)),
  );
};
