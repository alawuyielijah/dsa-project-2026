import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DomainError } from '../src/domain/errors.js';
import { newId, referenceCode } from '../src/domain/ids.js';

describe('ids', () => {
  it('creates UUIDs and readable booking references', () => {
    assert.match(newId(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    assert.match(referenceCode(), /^[A-Z2-9]{8}$/);
    assert.match(referenceCode(4), /^[A-Z2-9]{4}$/);
  });

  it('rejects invalid reference lengths with a domain error', () => {
    for (const length of [0, -1, 1.5, 65, '8']) {
      assert.throws(() => referenceCode(length), (error) =>
        error instanceof DomainError && error.code === 'VALIDATION');
    }
  });
});
