/** A field of the `/bip` embed. */
export interface BipField {
  /** Title of the field. */
  name: string;
  /** Text of the field. */
  value: string;
  /** Whether it goes next to the others. */
  inline: boolean;
}

/** What the `/bip` embed shows, every value already written as text. */
export interface BipEmbedData {
  /** Number of the card. */
  title: string;
  /** The balance. */
  description: string;
  /** Date of the balance and state of the card. */
  fields: BipField[];
  /** Where the data comes from. */
  source: string;
}
