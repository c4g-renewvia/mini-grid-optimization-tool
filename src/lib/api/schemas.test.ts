import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  adminUpdateUserSchema,
  saveMiniGridSchema,
  updateProfileSchema,
} from './schemas';

const validRun = {
  name: 'Run',
  miniGridNodes: [],
  miniGridEdges: [],
  costBreakdown: {},
  poleCost: 1,
  lowVoltageCost: 2,
  highVoltageCost: 3,
};

describe('saveMiniGridSchema', () => {
  it('accepts a valid run', () => {
    assert.ok(saveMiniGridSchema.safeParse(validRun).success);
  });

  it('rejects negative or non-finite costs', () => {
    assert.ok(
      !saveMiniGridSchema.safeParse({ ...validRun, poleCost: -1 }).success
    );
    assert.ok(
      !saveMiniGridSchema.safeParse({ ...validRun, poleCost: Infinity }).success
    );
  });

  it('rejects oversized node lists', () => {
    const nodes = Array.from({ length: 5001 }, () => ({}));
    assert.ok(
      !saveMiniGridSchema.safeParse({ ...validRun, miniGridNodes: nodes })
        .success
    );
  });
});

describe('updateProfileSchema', () => {
  it('trims and lower-cases the email', () => {
    const r = updateProfileSchema.parse({
      name: ' Ada ',
      email: '  ADA@Example.COM ',
    });
    assert.deepEqual(r, { name: 'Ada', email: 'ada@example.com' });
  });

  it('rejects blank names and bad emails', () => {
    assert.ok(
      !updateProfileSchema.safeParse({ name: ' ', email: 'a@b.co' }).success
    );
    assert.ok(
      !updateProfileSchema.safeParse({ name: 'A', email: 'nope' }).success
    );
  });
});

describe('adminUpdateUserSchema', () => {
  it('only allows known roles and drops unknown keys', () => {
    assert.ok(
      !adminUpdateUserSchema.safeParse({ id: '1', role: 'ROOT' }).success
    );
    const r = adminUpdateUserSchema.parse({
      id: '1',
      role: 'STAFF',
      isAdmin: true,
    });
    assert.deepEqual(r, { id: '1', role: 'STAFF' });
  });
});

describe('saveMiniGridSchema length constraints', () => {
  const limits = {
    poleToPoleMaxLength: 30,
    poleToTerminalMaxLength: 20,
    poleToTerminalMinLength: 2,
  };

  it('accepts optional constraints and rejects malformed ones', () => {
    const ok = saveMiniGridSchema.safeParse({
      ...validRun,
      lengthConstraints: { low: limits, high: limits },
    });
    assert.ok(ok.success);
    assert.ok(
      !saveMiniGridSchema.safeParse({
        ...validRun,
        lengthConstraints: { low: limits },
      }).success
    );
    assert.ok(
      !saveMiniGridSchema.safeParse({
        ...validRun,
        lengthConstraints: {
          low: { ...limits, poleToPoleMaxLength: -1 },
          high: limits,
        },
      }).success
    );
  });
});
