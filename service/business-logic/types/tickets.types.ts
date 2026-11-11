/** How a server runs its tickets. */
export interface TicketSettings {
  /** Role that sees and closes every ticket. */
  staffRoleId: string | undefined;
  /** Category where the channels are created. */
  categoryId: string | undefined;
}
