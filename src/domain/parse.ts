/** Parse currency and quantities exactly from user-entered decimal strings. */
export function parseAudCents(input: string): number {
  const s = input.trim().replace(/^\$/, '').replace(/,/g, '');
  if (!/^\d+(?:\.\d{1,2})?$/.test(s)) throw new Error('Enter a valid AUD amount (max 2 decimal places)');
  const [whole, fractional = ''] = s.split('.');
  const cents = BigInt(whole) * 100n + BigInt(fractional.padEnd(2, '0'));
  if (cents > 1_000_000_000_000n) throw new Error('Amount too large');
  return Number(cents);
}
export function parseQuantityMilli(input: string): number {
  const s = input.trim();
  if (!/^\d+(?:\.\d{1,3})?$/.test(s)) throw new Error('Enter a valid quantity (max 3 decimal places)');
  const [whole, fractional = ''] = s.split('.');
  const units = BigInt(whole) * 1000n + BigInt(fractional.padEnd(3, '0'));
  if (units < 1n || units > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Quantity out of range');
  return Number(units);
}
