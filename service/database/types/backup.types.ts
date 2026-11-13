/** Where the copies go and how many are kept. */
export interface BackupSchedule {
  /** Folder where the copies are saved. */
  dir: string;
  /** How many copies to keep; the oldest are deleted. */
  keep: number;
}
