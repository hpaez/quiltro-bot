/** Chilean banks and card issuers whose BINs the bot can list. */
export enum ChileanBank {
  BancoEstado = 'bancoestado',
  Chile = 'chile',
  Santander = 'santander',
  Bci = 'bci',
  Itau = 'itau',
  Scotiabank = 'scotiabank',
  Bice = 'bice',
  Security = 'security',
  Internacional = 'internacional',
  Consorcio = 'consorcio',
  Falabella = 'falabella',
  Ripley = 'ripley',
  Cencosud = 'cencosud',
  Lider = 'lider',
  Coopeuch = 'coopeuch',
  Tenpo = 'tenpo',
  MercadoPago = 'mercadopago',
  LosHeroes = 'losheroes',
  Prex = 'prex',
  LosAndes = 'losandes',
  Tricot = 'tricot',
  Hsbc = 'hsbc',
  SumUp = 'sumup',
}

/** One BIN of a bank. */
export interface BankBin {
  /** The first 6 digits. */
  bin: string;
  /** Card network (`VISA`). */
  scheme?: string;
  /** `credit` or `debit`. */
  type?: string;
  /** Level of the card (`GOLD`, `CORPORATE`). */
  level?: string;
}
