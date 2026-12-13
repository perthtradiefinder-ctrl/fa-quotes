import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateQuote, approveRevision, nextDraftRevision, customerQuote, aud, type PricingLine, type QuoteRevision} from '../src/domain/quote.ts';
const line = (id: string, cents: number, taxBasis: 'inclusive' | 'exclusive' = 'inclusive'): PricingLine =>
  ({id, label: 'Supply and install', kind: 'installation', quantityMilli: 1000, unitPriceCents: cents, taxBasis});

test('A$4,500 + A$450 is A$4,950 GST-inclusive, GST A$450', () => {
  const x = calculateQuote([line('supply', 450_000), line('install', 45_000)]);
  assert.deepEqual([x.netCents, x.gstCents, x.grossCents], [450_000, 45_000, 495_000]);
});
test('exclusive GST calculation gives A$1,100 on A$1,000 ex GST', () => {
  const x = calculateQuote([line('x', 100_000, 'exclusive')]);
  assert.deepEqual([x.netCents, x.gstCents, x.grossCents], [100_000, 10_000, 110_000]);
});
test('quantity in thousandths does not use floating point', () => {
  const x = calculateQuote([{...line('x', 9_999), quantityMilli: 1500}]);
  assert.equal(x.grossCents, 14_999);
});
test('GST rounding is deterministic, per line', () => {
  const x = calculateQuote([line('a', 1), line('b', 1)]);
  assert.deepEqual([x.netCents, x.gstCents, x.grossCents], [2, 0, 2]);
});
test('inclusive and exclusive lines can coexist with visible totals', () => {
  const x = calculateQuote([line('a', 11_000), line('b', 10_000, 'exclusive')]);
  assert.deepEqual([x.netCents, x.gstCents, x.grossCents], [20_000, 2_000, 22_000]);
});
test('invalid quantities are refused', () => {
  assert.throws(() => calculateQuote([{...line('a', 123), quantityMilli: 0}]));
  assert.throws(() => calculateQuote([{...line('a', 123), quantityMilli: 1.5}]));
  assert.throws(() => calculateQuote([{...line('a', -1)}]));
});
test('duplicate IDs and empty quotes fail', () => {
  assert.throws(() => calculateQuote([]));
  assert.throws(() => calculateQuote([line('a', 1), line('a', 2)]));
});
test('excessively large values fail safely', () => {
  assert.throws(() => calculateQuote([{...line('a', 1_000_000_000_001)}]));
});
const draft: QuoteRevision = {
  id: 'revision-1', workspaceId: 'workspace-a', quoteId: 'quote-1',
  version: 1, status: 'draft',
  lines: [{...line('a', 11000), internalCostCents: 5000}]
};
test('only contractor-approved revisions can be exported', () => {
  assert.throws(() => customerQuote(draft));
  const approved = approveRevision(draft, 'contractor-1', '2026-11-09T00:00:00Z');
  const doc = customerQuote(approved);
  assert.equal(doc.grossCents, 11000);
  assert.ok(!JSON.stringify(doc).includes('internalCost'));
  assert.ok(!JSON.stringify(doc).includes('5000'));
});
test('approved revision cannot be reapproved', () => {
  const a = approveRevision(draft, 'owner', '2026-11-09T00:00:00Z');
  assert.throws(() => approveRevision(a, 'owner', '2026-11-09T00:00:00Z'));
});
test('new draft is separate from immutable approved version', () => {
  const a = approveRevision(draft, 'owner', '2026-11-09T00:00:00Z');
  const b = nextDraftRevision(a, 'revision-2');
  b.lines[0].unitPriceCents = 20000;
  assert.equal(a.lines[0].unitPriceCents, 11000);
  assert.deepEqual([b.version, b.status, b.workspaceId], [2, 'draft', 'workspace-a']);
});
test('AUD formatting', () => assert.equal(aud(495000), '$4,950.00'));
