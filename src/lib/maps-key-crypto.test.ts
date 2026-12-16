import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { decryptMapsApiKey, encryptMapsApiKey } from './maps-key-crypto';

const saved = {
  m: process.env.MAPS_KEY_ENCRYPTION_SECRET,
  a: process.env.AUTH_SECRET,
};
afterEach(() => {
  const restore = (k: string, v: string | undefined) =>
    v === undefined ? delete process.env[k] : (process.env[k] = v);
  restore('MAPS_KEY_ENCRYPTION_SECRET', saved.m);
  restore('AUTH_SECRET', saved.a);
});

describe('maps key encryption', () => {
  it('round-trips a key', () => {
    process.env.MAPS_KEY_ENCRYPTION_SECRET = 'secret-one';
    const payload = encryptMapsApiKey('AIza-test-key');
    assert.notEqual(payload.cipherText, 'AIza-test-key');
    assert.equal(decryptMapsApiKey(payload), 'AIza-test-key');
  });

  it('uses a fresh IV each time', () => {
    process.env.MAPS_KEY_ENCRYPTION_SECRET = 'secret-one';
    assert.notEqual(encryptMapsApiKey('k').iv, encryptMapsApiKey('k').iv);
  });

  it('falls back to AUTH_SECRET', () => {
    delete process.env.MAPS_KEY_ENCRYPTION_SECRET;
    process.env.AUTH_SECRET = 'auth-secret';
    assert.equal(decryptMapsApiKey(encryptMapsApiKey('k')), 'k');
  });

  it('fails to decrypt with a different secret', () => {
    process.env.MAPS_KEY_ENCRYPTION_SECRET = 'secret-one';
    const payload = encryptMapsApiKey('k');
    process.env.MAPS_KEY_ENCRYPTION_SECRET = 'secret-two';
    assert.throws(() => decryptMapsApiKey(payload));
  });

  it('fails to decrypt tampered ciphertext', () => {
    process.env.MAPS_KEY_ENCRYPTION_SECRET = 'secret-one';
    const payload = encryptMapsApiKey('some-longer-key-value');
    const bytes = Buffer.from(payload.cipherText, 'base64');
    bytes[0] ^= 1;
    assert.throws(() =>
      decryptMapsApiKey({ ...payload, cipherText: bytes.toString('base64') })
    );
  });

  it('throws when no secret is configured', () => {
    delete process.env.MAPS_KEY_ENCRYPTION_SECRET;
    delete process.env.AUTH_SECRET;
    assert.throws(() => encryptMapsApiKey('k'), /must be set/);
  });
});
