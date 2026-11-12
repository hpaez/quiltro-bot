/** Data of the domain embeds, ready to show. */

/** How worrying the state of a domain is; it sets the color of the `/domain` embed. */
export type DomainAlert = 'ok' | 'warning' | 'critical' | 'unknown';

/** One block of the `/domain` embed. */
export interface DomainSectionEmbedData {
  /** Title with its icon (`🧭 DNS`). */
  name: string;
  /** Lines of the block, already formatted. */
  lines: string[];
}

/** A link to another place where the domain can be looked up. */
export interface DomainLinkEmbedData {
  label: string;
  url: string;
}

/** What the `/domain` embed shows about a domain. */
export interface DomainEmbedData {
  /** The domain, as the user would write it. */
  domain: string;
  alert: DomainAlert;
  sections: DomainSectionEmbedData[];
  links: DomainLinkEmbedData[];
}

/** One section of the domain embed, with how worrying it is. */
export interface DomainSection {
  /** The section, ready to show. */
  section: DomainSectionEmbedData;
  /** How worrying what it says is. */
  alert: DomainAlert;
}
