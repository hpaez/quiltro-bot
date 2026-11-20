/** Rules an address that came from outside must follow to be downloaded. */
export interface UrlRules {
  /** Hosts allowed (`pearlcdn.com` also lets in `s1.pearlcdn.com`); without them any public host. */
  hosts?: readonly string[];
}

/** An address to check with `isAllowedUrl`, and the rules it must follow. */
export interface UrlCheck extends UrlRules {
  /** The address, as it came from outside. */
  url: string;
}
