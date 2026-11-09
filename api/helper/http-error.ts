/** A failure that the API answers with a status and a message the website can show. */
export class ApiError extends Error {
  /** HTTP status of the answer. */
  readonly status: number;
  /** Short name of the failure (`unauthorized`, `forbidden`...), for the website to act on. */
  readonly code: string;

  /**
   * @param status - HTTP status of the answer.
   * @param code - Short name of the failure.
   * @param message - What the person can read.
   */
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}
