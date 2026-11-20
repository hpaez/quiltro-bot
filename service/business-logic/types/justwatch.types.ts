import type { MessageKey } from '../../i18n/types/i18n.types';
import type { MarketEmbedField } from './market.types';

/** What the `/justwatch` embed shows about a movie or series. */
export interface MovieEmbedData {
  /** Title with its year (`Origen (2010)`). */
  title: string;
  /** Page of the title on JustWatch. */
  url: string;
  /** Plot, when JustWatch has one. */
  description?: string;
  /** Poster image URL, when JustWatch has one. */
  poster?: string;
  /** Wide picture of the title, when JustWatch has one. */
  backdrop?: string;
  /** Details and where to watch it, in the order the embed shows them. */
  fields: MarketEmbedField[];
}

/** How the platforms of one kind of offer are shown. */
export interface OfferGroup {
  /** Key of the name of the field (`📺 Suscripción`). */
  name: MessageKey;
  /** Types of offer that go in the field (`FLATRATE`). */
  types: string[];
  /** Whether each platform shows its price. */
  priced: boolean;
}
