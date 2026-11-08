import { BlockList, isIPv6 } from 'node:net';
import tls from 'node:tls';
import type { CertificateInfo } from './types/domain.types';

const PORT = 443;
const TIMEOUT_MS = 5000;

/** Addresses that are not on the public internet: the bot never connects to them. */
const NON_PUBLIC = new BlockList();
for (const [network, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  NON_PUBLIC.addSubnet(network, prefix, 'ipv4');
}
// No `::ffff:0:0/96` here: Node already matches every IPv4 address against it,
// which would turn all of them into private ones.
for (const [network, prefix] of [
  ['::', 128],
  ['::1', 128],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const) {
  NON_PUBLIC.addSubnet(network, prefix, 'ipv6');
}

/**
 * Tells whether an address is on the public internet.
 *
 * @param address - IPv4 or IPv6 address.
 * @returns `false` for loopback, private, link-local and other reserved ranges.
 */
export const isPublicAddress = (address: string): boolean =>
  !NON_PUBLIC.check(address, isIPv6(address) ? 'ipv6' : 'ipv4');

/**
 * Reads the certificate a server shows. It connects to the address we already
 * checked (not to the name), so the answer of the DNS cannot change in between.
 *
 * @param address - Public IP address of the domain.
 * @param domain - The domain, sent as the server name so the right certificate is chosen.
 * @returns The certificate, or `undefined` when nothing answered with one.
 */
export function readCertificate(
  address: string,
  domain: string,
): Promise<CertificateInfo | undefined> {
  return new Promise(resolve => {
    const socket = tls.connect({
      host: address,
      port: PORT,
      servername: domain,
      // An expired or wrong certificate is exactly what we want to report.
      rejectUnauthorized: false,
      timeout: TIMEOUT_MS,
    });

    socket.once('secureConnect', () => {
      const certificate = socket.getPeerCertificate();
      const validTo = new Date(certificate.valid_to);
      const issuer = certificate.issuer.O ?? certificate.issuer.CN;

      resolve(
        Number.isNaN(validTo.getTime())
          ? undefined
          : {
              issuer: typeof issuer === 'string' ? issuer : undefined,
              validTo: validTo.toISOString(),
              trusted: socket.authorized,
              problem: socket.authorized
                ? undefined
                : String(socket.authorizationError),
            },
      );
      socket.end();
    });
    socket.once('timeout', () => {
      resolve(undefined);
      socket.destroy();
    });
    socket.once('error', () => {
      resolve(undefined);
      socket.destroy();
    });
  });
}
