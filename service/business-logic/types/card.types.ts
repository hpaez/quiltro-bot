/** Payment providers whose official test cards `/card test` shows. */
export enum TestCardProvider {
  Transbank = 'transbank',
  Stripe = 'stripe',
}

/** An official test card of a payment provider. */
export interface TestCard {
  /** Card network and kind (`VISA`, `Redcompra`). */
  label: string;
  /** Number, grouped as it is printed. */
  number: string;
  /** Security code to type. */
  cvv: string;
  /** What the sandbox answers with this card. */
  result: string;
}

/** Logo of the service whose data a `/card` embed shows. */
export interface CardLogo {
  /** Address of the image (PNG or JPG; Discord does not show SVG or ICO). */
  url: string;
  /** Whether it is wide (a wordmark), so it goes as the thumbnail instead of the author icon. */
  wide: boolean;
}

/** The test cards of one provider. */
export interface TestCardSet {
  /** Name of the provider (`Transbank`). */
  name: string;
  /** Environment where the cards work (`ambiente de integración`). */
  environment: string;
  /** Page of the provider that lists them. */
  docsUrl: string;
  /** Rule for the expiry date. */
  expiry: string;
  /** Extra steps of the sandbox (test RUT and password, for instance). */
  notes?: string;
  /** Logo of the provider. */
  logo: CardLogo;
  /** The cards. */
  cards: TestCard[];
}

/** A field of a `/card` embed. */
export interface CardField {
  /** Title of the field. */
  name: string;
  /** Text of the field. */
  value: string;
  /** Whether it goes next to the others. */
  inline: boolean;
}

/** What a `/card` embed shows, every value already written as text. */
export interface CardEmbedData {
  /** Name of the service whose data it shows (`binlist.net`, `Stripe`). */
  provider: string;
  /** Logo of that service. */
  logo: CardLogo;
  /** Title of the embed. */
  title: string;
  /** Page the title links to. */
  url?: string;
  /** Text under the title. */
  description?: string;
  /** The data. */
  fields: CardField[];
  /** Where the data comes from. */
  source: string;
}

/** The BIN read from what the user wrote. */
export interface ParsedBin {
  /** Up to the first 8 digits. */
  bin: string;
  /** Whether the user pasted a whole card number. */
  wasFullNumber: boolean;
}
