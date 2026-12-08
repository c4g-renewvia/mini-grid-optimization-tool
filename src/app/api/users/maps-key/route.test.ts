import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import {
  decryptMapsApiKey,
  encryptMapsApiKey,
} from '../../../../lib/maps-key-crypto';

let session: { user: { id: string } } | null = {
  user: { id: 'test-user' },
};
let stored: ReturnType<typeof encryptMapsApiKey> | null = null;
let writes = 0;

mock.module('../../../../lib/auth.ts', {
  namedExports: { auth: async () => session },
});
mock.module('../../../../lib/prisma.ts', {
  namedExports: {
    prisma: {
      $queryRaw: async () =>
        stored
          ? [
              {
                mapsApiKeyCipher: stored.cipherText,
                mapsApiKeyIv: stored.iv,
                mapsApiKeyTag: stored.tag,
              },
            ]
          : [],
      $executeRaw: async (
        _strings: TemplateStringsArray,
        ...values: unknown[]
      ) => {
        writes++;
        stored = {
          cipherText: values[0] as string,
          iv: values[1] as string,
          tag: values[2] as string,
        };
        return 1;
      },
    },
  },
});

const { GET, PUT } = await import('./route');

test('saved Maps keys survive reads and decryption failures without database writes', async () => {
  const originalSecret = process.env.MAPS_KEY_ENCRYPTION_SECRET;
  const originalAuthSecret = process.env.AUTH_SECRET;
  const apiKey = 'test-maps-api-key-for-persistence';
  const errors = mock.method(console, 'error', () => {});

  try {
    process.env.MAPS_KEY_ENCRYPTION_SECRET = 'test-original-secret';
    const saved = await PUT(
      new Request('http://localhost/api/users/maps-key', {
        method: 'PUT',
        body: JSON.stringify({ apiKey }),
      })
    );
    assert.equal(saved.status, 200);
    assert.equal(writes, 1);
    const encrypted = stored;
    assert.ok(encrypted);
    assert.equal(decryptMapsApiKey(encrypted), apiKey);

    for (let refresh = 0; refresh < 2; refresh++) {
      const response = await GET();
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { hasKey: true, apiKey });
    }

    for (const secret of ['test-different-secret', '']) {
      process.env.MAPS_KEY_ENCRYPTION_SECRET = secret;
      delete process.env.AUTH_SECRET;
      const response = await GET();
      assert.equal(response.status, 500);
      const body = await response.json();
      assert.equal(body.hasKey, true);
      assert.match(body.error, /not been deleted/);
      assert.equal(body.apiKey, undefined);
      assert.equal(stored, encrypted);
      assert.equal(writes, 1);
    }
    assert.equal(errors.mock.callCount(), 2);

    process.env.MAPS_KEY_ENCRYPTION_SECRET = 'test-original-secret';
    assert.deepEqual(await (await GET()).json(), { hasKey: true, apiKey });

    // Accounts using the existing AUTH_SECRET fallback remain supported.
    delete process.env.MAPS_KEY_ENCRYPTION_SECRET;
    process.env.AUTH_SECRET = 'test-original-secret';
    assert.deepEqual(await (await GET()).json(), { hasKey: true, apiKey });
    assert.equal(writes, 1);

    process.env.MAPS_KEY_ENCRYPTION_SECRET = 'test-replacement-secret';
    const replacementKey = 'test-replacement-maps-api-key';
    const replacement = await PUT(
      new Request('http://localhost/api/users/maps-key', {
        method: 'PUT',
        body: JSON.stringify({ apiKey: replacementKey }),
      })
    );
    assert.equal(replacement.status, 200);
    assert.deepEqual(await (await GET()).json(), {
      hasKey: true,
      apiKey: replacementKey,
    });
    assert.equal(writes, 2);

    stored = null;
    assert.deepEqual(await (await GET()).json(), { hasKey: false });
    session = null;
    assert.equal((await GET()).status, 401);
    session = { user: { id: 'anonymous-user' } };
    assert.equal((await GET()).status, 401);
  } finally {
    if (originalSecret === undefined) {
      delete process.env.MAPS_KEY_ENCRYPTION_SECRET;
    } else {
      process.env.MAPS_KEY_ENCRYPTION_SECRET = originalSecret;
    }
    if (originalAuthSecret === undefined) {
      delete process.env.AUTH_SECRET;
    } else {
      process.env.AUTH_SECRET = originalAuthSecret;
    }
    errors.mock.restore();
  }
});
