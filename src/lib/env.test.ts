import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkEnv } from './env';

test('flags a missing DATABASE_URL as an error and optional vars as warnings', () => {
  const report = checkEnv({ NODE_ENV: 'production' });
  assert.equal(report.errors.length, 1);
  assert.match(report.errors[0], /DATABASE_URL/);
  assert.ok(report.warnings.some((w) => w.startsWith('AUTH_SECRET')));
});

test('passes when everything is configured', () => {
  const report = checkEnv({
    NODE_ENV: 'production',
    DATABASE_URL: 'postgres://x',
    AUTH_SECRET: 's',
    BACKEND_URL: 'https://solver.example',
    VAPID_PRIVATE_KEY: 'a',
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: 'b',
  });
  assert.deepEqual(report, { errors: [], warnings: [] });
});
