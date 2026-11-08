/**
 * FA-Quotes pricing rules. All amounts are integer Australian cents.
 * Quantities are integer thousandths of a unit (e.g. 1.5 m² = 1500).
 * Domain calculations never depend on floating point arithmetic.
 */
export type TaxBasis = 'inclusive' | 'exclusive';
export type LineKind = 'supply' | 'installation' | 'preparation' | 'other';
export type QuoteStatus = 'draft' | 'approved';

export interface PricingLine {
  id: string;
  label: string;
  kind: LineKind;
  quantityMilli: number;
  unitPriceCents: number;
  taxBasis: TaxBasis;
  /** Contractor-only. Must never reach any customer-facing document or API. */
  internalCostCents?: number;
}

export interface CalculatedLine {
  id: string;
  label: string;
  kind: LineKind;
  quantityMilli: number;
  unitPriceCents: number;
  taxBasis: TaxBasis;
  netCents: number;
  gstCents: number;
  grossCents: number;
}

export interface QuoteTotals {
  lines: CalculatedLine[];
  netCents: number;
  gstCents: number;
  grossCents: number;
}

const MAX_CENTS = 1_000_000_000_000; // cap is well below JS safe integer limit
function integer(value: number, field: string, minimum = 0): number {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new Error(`${field} must be a safe integer >= ${minimum}`);
  }
  return value;
}
function toSafeCents(value: bigint): number {
  if (value > BigInt(MAX_CENTS)) throw new Error('Quote amount exceeds allowed maximum');
  return Number(value);
}
function roundedDivision(numerator: bigint, denominator: bigint): bigint {
  return (numerator + denominator / 2n) / denominator;
}

export function calculateQuote(lines: readonly PricingLine[]): QuoteTotals {
  if (!lines.length) throw new Error('A quote needs at least one line');
  const seen = new Set<string>();
  const calculated: CalculatedLine[] = lines.map(line => {
    if (!line.id || seen.has(line.id)) throw new Error('Line IDs must be nonempty and unique');
    seen.add(line.id);
    if (!line.label.trim()) throw new Error('A quote line must have a description');
    if (!['supply', 'installation', 'preparation', 'other'].includes(line.kind)) {
      throw new Error('Unsupported quote line type');
    }
    if (line.taxBasis !== 'inclusive' && line.taxBasis !== 'exclusive') {
      throw new Error('Invalid GST basis');
    }
    const quantityMilli = integer(line.quantityMilli, 'quantityMilli', 1);
    const unitPriceCents = integer(line.unitPriceCents, 'unitPriceCents');
    const amount = roundedDivision(BigInt(quantityMilli) * BigInt(unitPriceCents), 1000n);
    let net: bigint;
    let gst: bigint;
    let gross: bigint;
    if (line.taxBasis === 'inclusive') {
      gross = amount;
      net = roundedDivision(gross * 10n, 11n);
      gst = gross - net;
    } else {
      net = amount;
      gst = roundedDivision(net, 10n);
      gross = net + gst;
    }
    return {
      id: line.id, label: line.label, kind: line.kind,
      quantityMilli, unitPriceCents, taxBasis: line.taxBasis,
      netCents: toSafeCents(net), gstCents: toSafeCents(gst), grossCents: toSafeCents(gross)
    };
  });
  const total = (key: 'netCents' | 'gstCents' | 'grossCents'): number =>
    toSafeCents(calculated.reduce((sum, line) => sum + BigInt(line[key]), 0n));
  return {lines: calculated, netCents: total('netCents'), gstCents: total('gstCents'), grossCents: total('grossCents')};
}

export interface QuoteRevision {
  id: string;
  workspaceId: string;
  quoteId: string;
  version: number;
  status: QuoteStatus;
  lines: PricingLine[];
  approvedBy?: string;
  approvedAt?: string;
}

/** Pure value transition. Persistence/RLS and irreversibility are enforced in SQL. */
export function approveRevision(revision: QuoteRevision, actorId: string, at: string): QuoteRevision {
  if (revision.status !== 'draft') throw new Error('Only draft revisions may be approved');
  if (!actorId.trim()) throw new Error('Approver must be identified');
  if (Number.isNaN(Date.parse(at))) throw new Error('Invalid approval timestamp');
  calculateQuote(revision.lines);
  return {...revision, status: 'approved', lines: revision.lines.map(l => ({...l})), approvedBy: actorId, approvedAt: at};
}

/** Revisions never edit the approved source revision. */
export function nextDraftRevision(approved: QuoteRevision, id: string): QuoteRevision {
  if (approved.status !== 'approved') throw new Error('New revisions must follow an approved revision');
  if (!id.trim() || id === approved.id) throw new Error('A new revision needs a different ID');
  return {id, workspaceId: approved.workspaceId, quoteId: approved.quoteId,
    version: integer(approved.version, 'version', 1) + 1, status: 'draft',
    lines: approved.lines.map(l => ({...l}))};
}

/** Explicit allow-list: never serialise contractor costs, rates of profit, margin or notes. */
export function customerQuote(revision: QuoteRevision) {
  if (revision.status !== 'approved') throw new Error('Customer exports require contractor approval');
  const totals = calculateQuote(revision.lines);
  return {
    quoteId: revision.quoteId, version: revision.version,
    approvedAt: revision.approvedAt,
    currency: 'AUD' as const, gstLabel: 'Australian GST (10%)' as const,
    ...totals
  };
}

export function aud(cents: number): string {
  integer(cents, 'cents');
  return new Intl.NumberFormat('en-AU', {style: 'currency', currency: 'AUD'}).format(cents / 100);
}
