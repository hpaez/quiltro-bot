/** What kind of failure an error is, to pick the mood of its gif. */
export enum ErrorMood {
  NotFound = 'notFound',
  Upstream = 'upstream',
  User = 'user',
  Bug = 'bug',
}
