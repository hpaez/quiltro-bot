/** What the registry knows about a domain (RDAP). */
export interface RdapInfo {
  /** Company the domain was bought through. */
  registrar?: string;
  /** ISO timestamps, as the registry sends them. */
  createdAt?: string;
  expiresAt?: string;
  updatedAt?: string;
  /** Registry flags (`client transfer prohibited`...). */
  status: string[];
  nameservers: string[];
}

/** Outcome of asking the registry. */
export type RdapResult =
  | { kind: 'found'; info: RdapInfo }
  | { kind: 'not-found' }
  | { kind: 'unavailable' };

/** DNS records of a domain; a kind of record with none is an empty list. */
export interface DnsRecords {
  a: string[];
  aaaa: string[];
  cname: string[];
  /** `10 mail.example.com`, by priority. */
  mx: string[];
  ns: string[];
  txt: string[];
}

/** The certificate a website shows on port 443. */
export interface CertificateInfo {
  issuer?: string;
  /** ISO timestamp of the expiration. */
  validTo: string;
  /** `false` when the certificate would not be accepted by a browser. */
  trusted: boolean;
  /** Why it is not trusted, as TLS reports it (`CERT_HAS_EXPIRED`...). */
  problem?: string;
}

/** Why there is no certificate to show. */
export type CertificateIssue = 'no-address' | 'private-address' | 'no-answer';

/** Everything found about a domain. */
export interface DomainReport {
  /** The domain in ASCII form (`xn--` for accents). */
  domain: string;
  rdap: RdapResult;
  dns: DnsRecords;
  certificate?: CertificateInfo;
  certificateIssue?: CertificateIssue;
}

/** An address the certificate can be read from. */
export interface UsableAddress {
  /** The IP address to connect to. */
  address: string;
}

/** Why no address of the domain can be used. */
export interface UnusableAddress {
  /** What is wrong. */
  issue: CertificateIssue;
}

/** Where to read the certificate from, or why it cannot be read. */
export type AddressChoice = UsableAddress | UnusableAddress;
