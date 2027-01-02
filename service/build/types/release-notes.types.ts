/** A change of a release, read from the title of a commit. */
export interface Change {
  /** Type of the commit (`feat`, `fix`, `chore`…), or `''` when the title has none. */
  type: string;
  /** What changed, with its scope and the number of its pull request. */
  text: string;
}

/** A group of changes of the release notes. */
export interface Section {
  /** Title of the group. */
  title: string;
  /** Types of commit that belong to it; without them, whatever no other group takes. */
  types?: readonly string[];
}

/** A release, as the GitHub API gives it. */
export interface Release {
  /** Tag of the release (`v2027.1.8`). */
  tag_name: string;
  /** Its notes. */
  body: string | null;
  /** Whether it is not published yet. */
  draft: boolean;
}

/** What is needed to complete the list of releases. */
export interface PublishedReleases {
  /** Releases the GitHub API listed, newest first. */
  releases: readonly Release[];
  /** The release the deploy just published. */
  published: Release;
}
