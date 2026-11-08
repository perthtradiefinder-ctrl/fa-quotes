import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAudCents, parseQuantityMilli} from '../src/domain/parse.ts';
test('currency parser preserves cents without float arithmetic', () => {
  assert.equal(parseAudCents('$4,950.05'), 495005);
  assert.equal(parseAudCents('0.01'), 1);
  assert.equal(parseAudCents('100'), 10000);
  assert.throws(() => parseAudCents('12.345'));
  assert.throws(() => parseAudCents('-12'));
  assert.throws(() => parseAudCents('Infinity'));
});
test('quantity parser uses exact thousandths', () => {
  assert.equal(parseQuantityMilli('18.59'), 18590);
  assert.equal(parseQuantityMilli('1.005'), 1005);
  assert.throws(() => parseQuantityMilli('0'));
  assert.throws(() => parseQuantityMilli('1.0005'));
});
