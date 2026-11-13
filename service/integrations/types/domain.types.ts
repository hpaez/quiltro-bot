/** What the registry knows about a domain (RDAP). */
export interface RdapInfo {
  /** Company the domain was bought through. */
  registrar?: string;
  /** ISO timestamps, as the registry sends them. */
  createdAt?: string;
  /** ISO date when the registration expires. */
  expiresAt?: string;
  /** ISO date of the last change to the registration. */
  updatedAt?: string;
  /** Registry flags (`client transfer prohibited`...). */
  status: string[];
  /** Name servers of the domain, as the registry lists them. */
  nameservers: string[];
}

/** Outcome of asking the registry. */
export type RdapResult =
  | {
      /** The registry knows the domain. */
      kind: 'found';
      /** What the registry knows about it. */
      info: RdapInfo;
    }
  | {
      /** The registry does not have the domain. */
      kind: 'not-found';
    }
  | {
      /** The registry could not be asked. */
      kind: 'unavailable';
    };

/** DNS records of a domain; a kind of record with none is an empty list. */
export interface DnsRecords {
  /** IPv4 addresses. */
  a: string[];
  /** IPv6 addresses. */
  aaaa: string[];
  /** Names the domain is an alias of. */
  cname: string[];
  /** `10 mail.example.com`, by priority. */
  mx: string[];
  /** Name servers. */
  ns: string[];
  /** TXT records (SPF, verifications...). */
  txt: string[];
}

/** The certificate a website shows on port 443. */
export interface CertificateInfo {
  /** Who issued the certificate (`Let's Encrypt`). */
  issuer?: string;
  /** ISO timestamp of the expiration. */
  validTo: string;
  /** `false` when the certificate would not be accepted by a browser. */
  trusted: boolean;
  /** Why it is not trusted, as TLS reports it (`CERT_HAS_EXPIRED`...). */
  problem?: string;
}

/** Why there is no certificate to show. */
export enum CertificateIssue {
  NoAddress = 'no-address',
  PrivateAddress = 'private-address',
  NoAnswer = 'no-answer',
}

/** What happened when the certificate of the website was read. */
export type CertificateResult =
  | {
      /** The certificate could be read. */
      kind: 'found';
      /** The certificate. */
      info: CertificateInfo;
    }
  | {
      /** The certificate could not be read. */
      kind: 'missing';
      /** Why it could not be read. */
      issue: CertificateIssue;
    };

/** Everything found about a domain. */
export interface DomainReport {
  /** The domain in ASCII form (`xn--` for accents). */
  domain: string;
  /** What the registry says about the domain. */
  rdap: RdapResult;
  /** The DNS records of the domain. */
  dns: DnsRecords;
  /** The HTTPS certificate, or why it could not be read. */
  certificate: CertificateResult;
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
