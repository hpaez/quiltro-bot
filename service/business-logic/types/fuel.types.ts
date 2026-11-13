/** Data of the `/fuel` embed, ready to show. */

/** One fuel of the `/fuel` embed: its name and the cheapest stations. */
export interface FuelSectionEmbedData {
  /** Name of the fuel with its emoji (`⛽ Gasolina 93`). */
  name: string;
  /** One line per station, the cheapest first; a note when no station sells it. */
  lines: string[];
}

/** What the `/fuel` embed shows. */
export interface FuelEmbedData {
  /** Title of the embed (`Bencina más barata en Vallenar`). */
  title: string;
  /** Region and how many stations report prices. */
  description: string;
  /** One block per fuel, in the usual order (93, 95, 97, diésel, kerosene). */
  sections: FuelSectionEmbedData[];
  /** Where the data comes from. */
  source: string;
}
