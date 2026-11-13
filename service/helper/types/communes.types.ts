/** Regions of Chile, with the short name the bot shows. */
export enum Region {
  AricaYParinacota = 'Arica y Parinacota',
  Tarapaca = 'Tarapacá',
  Antofagasta = 'Antofagasta',
  Atacama = 'Atacama',
  Coquimbo = 'Coquimbo',
  Valparaiso = 'Valparaíso',
  Metropolitana = 'Metropolitana',
  OHiggins = "O'Higgins",
  Maule = 'Maule',
  Nuble = 'Ñuble',
  Biobio = 'Biobío',
  Araucania = 'La Araucanía',
  LosRios = 'Los Ríos',
  LosLagos = 'Los Lagos',
  Aysen = 'Aysén',
  Magallanes = 'Magallanes',
}

/** A commune of Chile. */
export interface Commune {
  /** Official name (`Viña del Mar`). */
  name: string;
  /** Region the commune belongs to. */
  region: Region;
}
