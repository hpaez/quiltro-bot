/** Data of the domain embeds, ready to show. */

/** How worrying the state of a domain is; it sets the color of the `/domain` embed. */
export enum DomainAlert {
  Ok = 'ok',
  Warning = 'warning',
  Critical = 'critical',
  Unknown = 'unknown',
}

/** One block of the `/domain` embed. */
export interface DomainSectionEmbedData {
  /** Title with its icon (`🧭 DNS`). */
  name: string;
  /** Lines of the block, already formatted. */
  lines: string[];
}

/** A link to another place where the domain can be looked up. */
export interface DomainLinkEmbedData {
  /** Text of the button (`RDAP`). */
  label: string;
  /** Page the button opens. */
  url: string;
}

/** What the `/domain` embed shows about a domain. */
export interface DomainEmbedData {
  /** The domain, as the user would write it. */
  domain: string;
  /** The most worrying state of the domain; it sets the color of the embed. */
  alert: DomainAlert;
  /** Registration, DNS and certificate, each one as a field. */
  sections: DomainSectionEmbedData[];
  /** Buttons to the pages where the data comes from. */
  links: DomainLinkEmbedData[];
}

/** One section of the domain embed, with how worrying it is. */
export interface DomainSection {
  /** The section, ready to show. */
  section: DomainSectionEmbedData;
  /** How worrying what it says is. */
  alert: DomainAlert;
}
