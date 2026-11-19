import { EventEmitter } from 'node:events';
import tls from 'node:tls';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isPublicAddress,
  readCertificate,
} from '../../../service/integrations/tls';

/** A socket that only emits what the test says. */
class FakeSocket extends EventEmitter {
  authorized = true;
  authorizationError: unknown = undefined;
  certificate: { valid_to: string; issuer: Record<string, unknown> } = {
    valid_to: 'Aug 14 12:00:00 2030 GMT',
    issuer: { O: "Let's Encrypt", CN: 'R3' },
  };
  end = vi.fn();
  destroy = vi.fn();
  getPeerCertificate = () => this.certificate;
}

const connectTo = (socket: FakeSocket) =>
  vi.spyOn(tls, 'connect').mockReturnValue(socket as never);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('isPublicAddress', () => {
  it.each([
    '0.0.0.0',
    '10.1.2.3',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '198.18.0.1',
    '224.0.0.1',
    '240.0.0.1',
    '::',
    '::1',
    'fc00::1',
    'fd12:3456::1',
    'fe80::1',
    'ff02::1',
    '::ffff:127.0.0.1',
    '::127.0.0.1',
    '::a9fe:a9fe',
    '64:ff9b::7f00:1',
    '64:ff9b:1::1',
    '2001:db8::1',
    '2002:7f00:1::1',
  ])('[ERROR] refuses %s', address => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it.each([
    '1.1.1.1',
    '8.8.8.8',
    '172.32.0.1',
    '203.0.113.10',
    '2606:4700::1111',
    '2a00:1450:4001::1',
  ])('[SUCCESS] accepts %s', address => {
    expect(isPublicAddress(address)).toBe(true);
  });
});

describe('readCertificate', () => {
  it('[ERROR] gives nothing when the connection fails', async () => {
    const socket = new FakeSocket();
    connectTo(socket);

    const result = readCertificate('203.0.113.10', 'ejemplo.cl');
    socket.emit('error', new Error('ECONNREFUSED'));

    await expect(result).resolves.toBeUndefined();
    expect(socket.destroy).toHaveBeenCalled();
  });

  it('[ERROR] gives nothing when the server takes too long', async () => {
    const socket = new FakeSocket();
    connectTo(socket);

    const result = readCertificate('203.0.113.10', 'ejemplo.cl');
    socket.emit('timeout');

    await expect(result).resolves.toBeUndefined();
    expect(socket.destroy).toHaveBeenCalled();
  });

  it('[ERROR] gives nothing when the certificate has no valid date', async () => {
    const socket = new FakeSocket();
    socket.certificate = { valid_to: 'garbage', issuer: {} };
    connectTo(socket);

    const result = readCertificate('203.0.113.10', 'ejemplo.cl');
    socket.emit('secureConnect');

    await expect(result).resolves.toBeUndefined();
  });

  it('[ERROR] reports the problem of a certificate that is not trusted', async () => {
    const socket = new FakeSocket();
    socket.authorized = false;
    socket.authorizationError = 'CERT_HAS_EXPIRED';
    connectTo(socket);

    const result = readCertificate('203.0.113.10', 'ejemplo.cl');
    socket.emit('secureConnect');

    await expect(result).resolves.toMatchObject({
      trusted: false,
      problem: 'CERT_HAS_EXPIRED',
    });
  });

  it('[SUCCESS] reads the issuer and the expiration of a trusted certificate', async () => {
    const socket = new FakeSocket();
    connectTo(socket);

    const result = readCertificate('203.0.113.10', 'ejemplo.cl');
    socket.emit('secureConnect');

    await expect(result).resolves.toEqual({
      issuer: "Let's Encrypt",
      validTo: '2030-08-14T12:00:00.000Z',
      trusted: true,
      problem: undefined,
    });
    expect(socket.end).toHaveBeenCalled();
  });

  it('[SUCCESS] falls back to the common name of the issuer', async () => {
    const socket = new FakeSocket();
    socket.certificate.issuer = { CN: 'My CA' };
    connectTo(socket);

    const result = readCertificate('203.0.113.10', 'ejemplo.cl');
    socket.emit('secureConnect');

    await expect(result).resolves.toMatchObject({ issuer: 'My CA' });
  });

  it('[SUCCESS] connects to the address, not the name, but sends the name', () => {
    const socket = new FakeSocket();
    const connect = connectTo(socket);

    void readCertificate('203.0.113.10', 'ejemplo.cl');

    expect(connect).toHaveBeenCalledWith(
      expect.objectContaining({
        host: '203.0.113.10',
        port: 443,
        servername: 'ejemplo.cl',
        rejectUnauthorized: false,
      }),
    );
  });

  it('[SUCCESS] leaves out an issuer that is not text', async () => {
    const socket = new FakeSocket();
    socket.certificate = {
      valid_to: 'Aug 14 12:00:00 2030 GMT',
      issuer: { O: ['Odd', 'Issuer'] },
    };
    connectTo(socket);

    const result = readCertificate('203.0.113.10', 'ejemplo.cl');
    socket.emit('secureConnect');

    await expect(result).resolves.toMatchObject({ issuer: undefined });
  });
});
