/** A territory a guild can occupy through siege war. */
export interface Territory {
  /** Short name used for the emblem file and the emoji (`valencia` → `valencia.jpg`). */
  slug: string;
  /** Texts that identify it in the site's occupation field (lowercase, no accents or symbols). */
  keywords: readonly string[];
  /** Where the emblem can be downloaded from; `undefined` when no source is known yet. */
  emblemUrl?: string;
}
