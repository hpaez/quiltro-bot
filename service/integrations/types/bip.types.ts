/** What the bip! portal says about a card. */
export interface BipBalance {
  /** Number of the card, as the portal writes it. */
  number?: string;
  /** State of the contract (`Contrato Activo`). */
  status?: string;
  /** Balance in pesos. */
  balance?: number;
  /** When the balance was taken, as an ISO timestamp. */
  date?: string;
  /** Whether the card exists and its contract is active. */
  valid: boolean;
}
