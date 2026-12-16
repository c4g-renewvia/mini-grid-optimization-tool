import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRateLimiter } from './rateLimit';

test('blocks after the limit and resets after the window', () => {
  const check = createRateLimiter(2, 1000);
  assert.equal(check('a', 0).allowed, true);
  assert.equal(check('a', 1).allowed, true);
  const blocked = check('a', 2);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 1);
  assert.equal(check('b', 2).allowed, true);
  assert.equal(check('a', 1001).allowed, true);
});
