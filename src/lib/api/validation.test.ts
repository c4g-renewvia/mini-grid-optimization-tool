import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { saveMiniGridSchema, adminUpdateUserSchema } from './schemas';
import { parseBody } from './validation';

const post = (body: string) =>
  new Request('http://x', { method: 'POST', body });
const valid = {
  name: 'Run',
  fileName: null,
  miniGridNodes: [{ name: 'A' }],
  miniGridEdges: [],
  costBreakdown: {},
  poleCost: 100,
  lowVoltageCost: 10,
  highVoltageCost: 20,
};

describe('parseBody', () => {
  it('accepts a valid mini-grid payload', async () => {
    const r = await parseBody(post(JSON.stringify(valid)), saveMiniGridSchema);
    assert.equal(r.ok, true);
  });

  it('rejects malformed JSON with 400', async () => {
    const r = await parseBody(post('{nope'), saveMiniGridSchema);
    assert.ok(!r.ok && r.response.status === 400);
  });

  it('reports the offending field', async () => {
    const r = await parseBody(
      post(JSON.stringify({ ...valid, poleCost: -1 })),
      saveMiniGridSchema
    );
    assert.ok(!r.ok);
    if (!r.ok) {
      assert.match((await r.response.json()).error, /^poleCost:/);
    }
  });

  it('drops unknown admin fields instead of passing them to the database', async () => {
    const r = await parseBody(
      post(JSON.stringify({ id: 'u1', role: 'ADMIN', mapsApiKeyCipher: 'x' })),
      adminUpdateUserSchema
    );
    assert.ok(r.ok);
    if (r.ok) assert.deepEqual(r.data, { id: 'u1', role: 'ADMIN' });
  });
});
